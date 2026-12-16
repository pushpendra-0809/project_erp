import { Injectable, NotFoundException } from '@nestjs/common';
import { ClassType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../redis/cache.service';

const STANDARD_PERIODS = [
  { number: 1, time: '08.50-09.40' },
  { number: 2, time: '09.40-10.30' },
  { number: 3, time: '10.40-11.30' },
  { number: 4, time: '11.30-12.20' },
  { number: 5, time: '12.20-1.10' },
  { number: 'LUNCH', time: '1.10-2.00', isBreak: true, label: 'Lunch Break' },
  { number: 6, time: '2.00-2.50' },
  { number: 7, time: '2.50-3.40' },
  { number: 8, time: '3.40-4.30' },
];

const CLASS_TYPE_LABELS: Record<ClassType, string> = {
  THEORY: 'Theory',
  LAB: 'Lab',
  ELECTIVE: 'Elective',
  WORKSHOP: 'Workshop',
};

@Injectable()
export class StudentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async getDashboardForUser(userId: string) {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        attendanceRecords: {
          include: { subject: true },
          orderBy: { subject: { code: 'asc' } },
        },
        semesterResults: {
          include: {
            subjects: { orderBy: { code: 'asc' } },
          },
          orderBy: { semester: 'asc' },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Student profile not found');
    }

    const scheduleByDay = await this.cache.getOrSet(
      `erp:cache:timetable:${profile.section}`,
      300,
      async () => {
        const slots = await this.prisma.timetableSlot.findMany({
          where: { section: profile.section },
          include: { subject: true },
          orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
        });

        const grouped: Record<string, unknown[]> = {
          Monday: [],
          Tuesday: [],
          Wednesday: [],
          Thursday: [],
          Friday: [],
        };

        for (const slot of slots) {
          if (!grouped[slot.dayOfWeek]) {
            grouped[slot.dayOfWeek] = [];
          }
          grouped[slot.dayOfWeek].push({
            period: slot.periodNumber,
            time: slot.timeRange,
            code: slot.subject.code,
            subject: slot.subject.name,
            faculty: slot.facultyName,
            room: slot.room,
            type: CLASS_TYPE_LABELS[slot.type],
          });
        }

        return grouped;
      },
    );

    const attendanceSubjects = profile.attendanceRecords.map((rec) => {
      const percentage =
        rec.total > 0
          ? Number(((rec.present / rec.total) * 100).toFixed(2))
          : 0;
      return {
        code: rec.subject.code,
        name: rec.subject.name,
        total: rec.total,
        present: rec.present,
        absent: rec.absent,
        exempt: rec.exempt ?? 0,
        percentage,
        verified: rec.verified,
      };
    });

    const totalLectures = attendanceSubjects.reduce((sum, s) => sum + s.total, 0);
    const totalPresent = attendanceSubjects.reduce(
      (sum, s) => sum + s.present,
      0,
    );
    const totalAbsent = attendanceSubjects.reduce((sum, s) => sum + s.absent, 0);
    const overallPercentage =
      totalLectures > 0
        ? Number(((totalPresent / totalLectures) * 100).toFixed(2))
        : 0;

    const completedSemesters = profile.semesterResults
      .filter((r) => !r.isCurrent)
      .map((r) => ({
        semester: r.semester,
        academicYear: r.academicYear,
        publishedOn: r.publishedOn,
        sgpa: r.sgpa,
        totalMarks: r.totalMarks,
        maxMarks: r.maxMarks,
        creditsEarned: r.creditsEarned,
        totalCredits: r.totalCredits,
        subjects: r.subjects.map((sub) => ({
          code: sub.code,
          name: sub.name,
          total: sub.total,
          max: sub.max,
          grade: sub.grade,
        })),
      }));

    const currentSem = profile.semesterResults.find((r) => r.isCurrent);
    const currentSemester = currentSem
      ? {
          semester: currentSem.semester,
          academicYear: currentSem.academicYear,
          publishedOn: currentSem.publishedOn,
          assessmentLabel: currentSem.assessmentLabel,
          maxMarksPerSubject: currentSem.maxMarksPerSubject,
          pendingAssessments: currentSem.pendingAssessments,
          subjects: currentSem.subjects.map((sub) => ({
            code: sub.code,
            name: sub.name,
            obtained: sub.obtained,
            max: sub.max,
          })),
        }
      : null;

    return {
      meta: {
        sourceType: 'api',
        rollNumber: profile.rollNumber,
        fullName: profile.fullName,
        section: profile.section,
        labGroup: profile.labGroup,
        electiveCode: profile.electiveCode,
        semester: profile.semester,
        session: profile.session,
        timetableEffectiveFrom: profile.timetableEffectiveFrom,
        classroom: profile.classroom,
      },
      timetable: {
        periods: STANDARD_PERIODS,
        scheduleByDay,
      },
      attendance: {
        headlinePercentage: overallPercentage,
        calculatedSummary: {
          totalLectures,
          present: totalPresent,
          absent: totalAbsent,
          percentage: overallPercentage,
        },
        discrepancyNote: null,
        subjects: attendanceSubjects,
      },
      results: {
        completedSemesters,
        currentSemester,
      },
    };
  }

  async getProfileForUser(userId: string) {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            email: true,
            role: true,
            createdAt: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Student profile not found');
    }

    return {
      rollNumber: profile.rollNumber,
      fullName: profile.fullName,
      email: profile.user.email,
      role: profile.user.role,
      section: profile.section,
      labGroup: profile.labGroup,
      electiveCode: profile.electiveCode,
      semester: profile.semester,
      session: profile.session,
      classroom: profile.classroom,
      timetableEffectiveFrom: profile.timetableEffectiveFrom,
      memberSince: profile.user.createdAt,
    };
  }

  async getCalendarEvents() {
    const events = await this.cache.getOrSet('erp:cache:calendar', 600, () =>
      this.prisma.academicEvent.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { eventDate: 'asc' },
      }),
    );

    return { events };
  }
}
