import { OutboxStatus } from '@prisma/client';
import { FacultyService } from '../src/faculty/faculty.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { OutboxRelayService } from '../src/worker/outbox-relay.service';

describe('Phase 8E: Transactional Outbox & BullMQ Relay', () => {
  it('FacultyService.updateAttendance writes AttendanceSummary, AuditLog, and OutboxEvent atomically', async () => {
    const txMock = {
      attendanceSummary: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({
          id: 'att-9',
          total: 20,
          present: 19,
          absent: 1,
          verified: true,
        }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({ id: 'aud-9' }) },
      outboxEvent: { create: jest.fn().mockResolvedValue({ id: 'out-9' }) },
    };

    const prisma = {
      studentProfile: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'stu-1',
          rollNumber: '2025CSE001',
          section: 'CSE-XX',
        }),
      },
      facultyProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'fac-1' }) },
      subject: {
        findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
      },
      facultyAssignment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'assign-1' }),
      },
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;

    const service = new FacultyService(prisma);
    await service.updateAttendance('fac-user-1', {
      studentRollNumber: '2025CSE001',
      subjectCode: '25CS301',
      total: 20,
      present: 19,
      absent: 1,
    });

    expect(txMock.outboxEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventType: 'ATTENDANCE_UPDATED',
        }),
      }),
    );
  });

  it('OutboxRelayService dispatches PENDING events with idempotent jobId and marks DISPATCHED', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'evt-1',
          eventType: 'ATTENDANCE_UPDATED',
          payload: { studentRollNumber: '2025CSE001' },
          attempts: 0,
        },
      ]),
      outboxEvent: {
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;

    const queue = {
      add: jest.fn().mockResolvedValue({ id: 'evt-1' }),
    };

    const relay = new OutboxRelayService(prisma, queue);
    const count = await relay.relayPendingEvents();

    expect(count).toBe(1);
    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledWith(
      'ATTENDANCE_UPDATED',
      expect.objectContaining({ outboxId: 'evt-1' }),
      expect.objectContaining({ jobId: 'evt-1' }),
    );
    expect(txMock.outboxEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-1' },
      data: { status: OutboxStatus.DISPATCHED },
    });
  });

  it('OutboxRelayService marks event FAILED after 5 relay failures', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'evt-fail',
          eventType: 'MARKS_UPDATED',
          payload: { studentRollNumber: '2025CSE001' },
          attempts: 4,
        },
      ]),
      outboxEvent: {
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;

    const queue = {
      add: jest.fn().mockRejectedValue(new Error('Redis down')),
    };

    const relay = new OutboxRelayService(prisma, queue);
    const count = await relay.relayPendingEvents();

    expect(count).toBe(0);
    expect(txMock.outboxEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-fail' },
      data: {
        attempts: 5,
        lastError: 'Redis down',
        status: OutboxStatus.FAILED,
      },
    });
  });

  it('OutboxRelayService applies exponential backoff and skips immediate retry', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'evt-backoff',
          eventType: 'ATTENDANCE_UPDATED',
          payload: {},
          attempts: 0,
        },
      ]),
      outboxEvent: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;
    const queue = { add: jest.fn().mockRejectedValue(new Error('Temp error')) };

    const relay = new OutboxRelayService(prisma, queue);
    await relay.relayPendingEvents();
    await relay.relayPendingEvents();

    expect(queue.add).toHaveBeenCalledTimes(1);
  });

  it('OutboxRelayService.recoverStaleDispatched skips waiting/active/delayed jobs and reclaims missing or failed jobs', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: 'evt-lost', attempts: 1 },
        { id: 'evt-active', attempts: 0 },
        { id: 'evt-delayed', attempts: 0 },
        { id: 'evt-failed', attempts: 2 },
      ]),
      outboxEvent: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;
    const removeMock = jest.fn().mockResolvedValue(undefined);
    const queue = {
      add: jest.fn(),
      getJob: jest.fn().mockImplementation(async (id: string) => {
        if (id === 'evt-active') return { id, getState: async () => 'active' } as never;
        if (id === 'evt-delayed') return { id, getState: async () => 'delayed' } as never;
        if (id === 'evt-failed') {
          return { id, getState: async () => 'completed', remove: removeMock } as never;
        }
        return undefined;
      }),
    };

    const relay = new OutboxRelayService(prisma, queue);
    const recovered = await relay.recoverStaleDispatched(60_000, 10);

    expect(recovered).toBe(2);
    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(txMock.outboxEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-lost' },
      data: {
        attempts: 2,
        lastError: 'BullMQ job missing during stale DISPATCHED recovery',
        status: OutboxStatus.PENDING,
      },
    });
    expect(txMock.outboxEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-failed' },
      data: {
        attempts: 3,
        lastError:
          'BullMQ job in terminal/unacked state (completed) during stale DISPATCHED recovery',
        status: OutboxStatus.PENDING,
      },
    });
  });
});
