import { Logger } from '@nestjs/common';
import { OutboxStatus } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { validateEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { ERP_EVENTS_QUEUE, OutboxRelayService } from './outbox-relay.service';

async function startWorker() {
  const logger = new Logger('ErpWorker');
  const env = validateEnv(process.env as Record<string, unknown>);

  const prisma = new PrismaService();
  await prisma.$connect();

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  const queue = new Queue(ERP_EVENTS_QUEUE, { connection });
  const relay = new OutboxRelayService(prisma, queue);

  const worker = new Worker(
    ERP_EVENTS_QUEUE,
    async (job) => {
      const outboxId = job.data?.outboxId as string | undefined;
      logger.log(`Processing ${job.name} (job=${job.id})`);

      // Database-level idempotent claim: only process if not already PROCESSED.
      if (outboxId) {
        const claimed = await prisma.outboxEvent.updateMany({
          where: { id: outboxId, status: { not: OutboxStatus.PROCESSED } },
          data: {
            status: OutboxStatus.PROCESSED,
            processedAt: new Date(),
          },
        });
        if (claimed.count === 0) {
          logger.log(`Skipping already-processed OutboxEvent ${outboxId}`);
        }
      }
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => {
    logger.error(`Job ${job?.id} failed: ${err.message}`);
  });

  const interval = setInterval(() => {
    void relay.relayPendingEvents().catch((err) => {
      logger.error(
        `Outbox relay error: ${err instanceof Error ? err.message : String(err)}`,
      );
    });
  }, 2000);

  const recoveryInterval = setInterval(() => {
    void relay.recoverStaleDispatched().catch((err) => {
      logger.error(
        `Outbox recovery error: ${err instanceof Error ? err.message : String(err)}`,
      );
    });
  }, 30000);

  logger.log('College ERP BullMQ worker + Outbox relay started');

  const shutdown = async () => {
    logger.log('Shutting down worker gracefully...');
    clearInterval(interval);
    clearInterval(recoveryInterval);
    await worker.close();
    await queue.close();
    await connection.quit();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

void startWorker();
