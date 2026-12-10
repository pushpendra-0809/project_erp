import { Logger } from '@nestjs/common';
import { OutboxStatus, Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

export const ERP_EVENTS_QUEUE = 'erp-events';

export type RelayQueue = Pick<Queue, 'add'> & Partial<Pick<Queue, 'getJob'>>;

export class OutboxRelayService {
  private readonly logger = new Logger(OutboxRelayService.name);
  private readonly nextRetryAt = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: RelayQueue,
  ) {}

  async relayPendingEvents(batchSize = 25): Promise<number> {
    const now = Date.now();
    return this.prisma.$transaction(async (tx) => {
      // Lock claimed PENDING rows so concurrent relay instances skip them.
      const pending = await tx.$queryRaw<
        Array<{
          id: string;
          eventType: string;
          payload: Prisma.JsonValue;
          attempts: number;
        }>
      >`
        SELECT "id", "eventType", "payload", "attempts"
        FROM "OutboxEvent"
        WHERE "status" = 'PENDING'::"OutboxStatus"
        ORDER BY "createdAt" ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      let dispatched = 0;

      for (const event of pending) {
        const retryAt = this.nextRetryAt.get(event.id) ?? 0;
        if (retryAt > now) {
          continue;
        }

        try {
          await this.queue.add(
            event.eventType,
            {
              outboxId: event.id,
              eventType: event.eventType,
              payload: event.payload,
            },
            {
              jobId: event.id,
              attempts: 3,
              backoff: { type: 'exponential', delay: 2000 },
              removeOnComplete: 1000,
              removeOnFail: 5000,
            },
          );

          await tx.outboxEvent.update({
            where: { id: event.id },
            data: { status: OutboxStatus.DISPATCHED },
          });
          this.nextRetryAt.delete(event.id);
          dispatched += 1;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          const nextAttempts = event.attempts + 1;
          const isDeadLetter = nextAttempts >= 5;

          await tx.outboxEvent.update({
            where: { id: event.id },
            data: {
              attempts: nextAttempts,
              lastError: message,
              status: isDeadLetter ? OutboxStatus.FAILED : OutboxStatus.PENDING,
            },
          });

          if (isDeadLetter) {
            this.nextRetryAt.delete(event.id);
          } else {
            const delayMs = Math.min(60_000, 2000 * 2 ** (nextAttempts - 1));
            this.nextRetryAt.set(event.id, now + delayMs);
          }

          this.logger.warn(
            `Failed to relay OutboxEvent ${event.id}: ${message}`,
          );
        }
      }

      return dispatched;
    });
  }

  /**
   * Reclaim DISPATCHED rows whose BullMQ job is missing (e.g., Redis restart/eviction
   * before worker completion), so events never remain stuck in DISPATCHED.
   */
  async recoverStaleDispatched(
    staleAfterMs = 60_000,
    batchSize = 25,
  ): Promise<number> {
    const getJob = this.queue.getJob?.bind(this.queue);
    if (!getJob) {
      return 0;
    }

    const cutoff = new Date(Date.now() - staleAfterMs);
    return this.prisma.$transaction(async (tx) => {
      const stale = await tx.$queryRaw<
        Array<{ id: string; attempts: number }>
      >`
        SELECT "id", "attempts"
        FROM "OutboxEvent"
        WHERE "status" = 'DISPATCHED'::"OutboxStatus"
          AND "createdAt" < ${cutoff}
        ORDER BY "createdAt" ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      let recovered = 0;
      for (const event of stale) {
        const job = await getJob(event.id);
        const state =
          job && typeof job.getState === 'function'
            ? await job.getState()
            : null;
        if (
          job &&
          (state === 'waiting' ||
            state === 'active' ||
            state === 'delayed' ||
            state === 'prioritized' ||
            state === 'waiting-children')
        ) {
          continue;
        }

        // Remove terminal/unacked BullMQ job (e.g. completed/failed) so re-dispatch
        // with jobId = event.id is not deduplicated as a no-op.
        if (job && typeof job.remove === 'function') {
          await job.remove();
        }

        const nextAttempts = event.attempts + 1;
        await tx.outboxEvent.update({
          where: { id: event.id },
          data: {
            attempts: nextAttempts,
            lastError: job
              ? `BullMQ job in terminal/unacked state (${String(state)}) during stale DISPATCHED recovery`
              : 'BullMQ job missing during stale DISPATCHED recovery',
            status:
              nextAttempts >= 5 ? OutboxStatus.FAILED : OutboxStatus.PENDING,
          },
        });
        recovered += 1;
      }

      if (recovered > 0) {
        this.logger.warn(
          `Recovered ${recovered} stale DISPATCHED OutboxEvent(s) missing from BullMQ`,
        );
      }

      return recovered;
    });
  }
}
