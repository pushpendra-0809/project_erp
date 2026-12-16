import { ClassType, PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

export function assertSafeSeedEnvironment(
  nodeEnv = process.env.NODE_ENV,
): void {
  if (nodeEnv === 'production') {
    throw new Error(
      'Refusing to execute demo seed script when NODE_ENV=production.',
    );
  }
}

async function main() {
  assertSafeSeedEnvironment();
  const demoPasswordHash = await argon2.hash('CollegeERP@2026', {
    type: argon2.argon2id,
  });

  // Clean up any legacy @abes.edu demo accounts before seeding @abes.ac.in accounts.
  await prisma.user.deleteMany({
    where: { email: { endsWith: '@abes.edu' } },
  });

  const studentUser = await prisma.user.upsert({
    where: { email: 'student@abes.ac.in' },
    update: {},
    create: {
      email: 'student@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.STUDENT,
    },
  });

  const student2User = await prisma.user.upsert({
    where: { email: 'student2@abes.ac.in' },
    update: {},
    create: {
      email: 'student2@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.STUDENT,
    },
  });

  const facultyUser = await prisma.user.upsert({
    where: { email: 'faculty@abes.ac.in' },
    update: {},
    create: {
      email: 'faculty@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.FACULTY,
    },
  });

  const faculty2User = await prisma.user.upsert({
    where: { email: 'faculty2@abes.ac.in' },
    update: {},
    create: {
      email: 'faculty2@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.FACULTY,
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@abes.ac.in' },
    update: {},
    create: {
      email: 'admin@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'superadmin@abes.ac.in' },
    update: {},
    create: {
      email: 'superadmin@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'deptadmin.cse@abes.ac.in' },
    update: {},
    create: {
      email: 'deptadmin.cse@abes.ac.in',
      passwordHash: demoPasswordHash,
      role: Role.DEPARTMENT_ADMIN,
      departmentScope: 'CSE',
    },
  });

  const facultyProfile = await prisma.facultyProfile.upsert({
    where: { userId: facultyUser.id },
    update: {},
    create: {
      userId: facultyUser.id,
      employeeCode: 'FAC-101',
      fullName: 'Faculty A',
      department: 'Computer Science & Engineering',
    },
  });

  const faculty2Profile = await prisma.facultyProfile.upsert({
    where: { userId: faculty2User.id },
    update: {},
    create: {
      userId: faculty2User.id,
      employeeCode: 'FAC-102',
      fullName: 'Faculty B',
      department: 'Computer Science & Engineering',
    },
  });

  const studentProfile = await prisma.studentProfile.upsert({
    where: { userId: studentUser.id },
    update: {},
    create: {
      userId: studentUser.id,
      rollNumber: '2025CSE001',
      fullName: 'Demo Student',
      section: 'CSE-XX',
      labGroup: 'G1',
      electiveCode: '25VA301',
      semester: 'Semester III',
      session: '2026-27 (ODD)',
      timetableEffectiveFrom: 'Sample Schedule',
      classroom: 'Academic Block',
    },
  });

  await prisma.studentProfile.upsert({
    where: { userId: student2User.id },
    update: {},
    create: {
      userId: student2User.id,
      rollNumber: '2025CSE002',
      fullName: 'Second Student',
      section: 'CSE-YY',
      labGroup: 'G2',
      electiveCode: '25VA301',
      semester: 'Semester III',
      session: '2026-27 (ODD)',
      timetableEffectiveFrom: 'Sample Schedule',
      classroom: 'Academic Block',
    },
  });

  const subjectsData = [
    { code: '25CS301', name: 'Object Oriented Programming Paradigm', credits: 4 },
    { code: '25CS302', name: 'Operating System', credits: 4 },
    { code: '25CS303', name: 'Advance Data Structure', credits: 4 },
    { code: '25HU302', name: 'Technical Communication', credits: 3 },
    { code: '25CS351', name: 'OOP Paradigm Lab (G1)', credits: 2 },
    { code: '25OE3XX', name: 'Discrete Structure & Theory of Logic', credits: 3 },
    { code: '25VA301', name: 'Value Added Elective', credits: 2 },
    { code: '25VA351', name: 'FSD Workshop-I', credits: 2 },
  ];

  const subjectByCode: Record<string, string> = {};
  for (const s of subjectsData) {
    const upserted = await prisma.subject.upsert({
      where: { code: s.code },
      update: { name: s.name, credits: s.credits },
      create: s,
    });
    subjectByCode[s.code] = upserted.id;
  }

  const timetableSlots = [
    {
      section: 'CSE-XX',
      dayOfWeek: 'Monday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectId: subjectByCode['25CS301'],
      facultyName: 'Faculty A',
      room: 'Room 101',
      type: ClassType.THEORY,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Monday',
      periodNumber: 2,
      timeRange: '09.40-10.30',
      subjectId: subjectByCode['25CS302'],
      facultyName: 'Faculty B',
      room: 'Room 101',
      type: ClassType.THEORY,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Monday',
      periodNumber: 3,
      timeRange: '10.40-11.30',
      subjectId: subjectByCode['25CS303'],
      facultyName: 'Faculty C',
      room: 'Room 101',
      type: ClassType.THEORY,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Tuesday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectId: subjectByCode['25CS351'],
      facultyName: 'Faculty A',
      room: 'Lab 01',
      type: ClassType.LAB,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Tuesday',
      periodNumber: 2,
      timeRange: '09.40-10.30',
      subjectId: subjectByCode['25CS351'],
      facultyName: 'Faculty A',
      room: 'Lab 01',
      type: ClassType.LAB,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Wednesday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectId: subjectByCode['25HU302'],
      facultyName: 'Faculty D',
      room: 'Room 101',
      type: ClassType.THEORY,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Wednesday',
      periodNumber: 2,
      timeRange: '09.40-10.30',
      subjectId: subjectByCode['25OE3XX'],
      facultyName: 'Faculty E',
      room: 'Room 101',
      type: ClassType.THEORY,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Thursday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectId: subjectByCode['25VA301'],
      facultyName: 'Faculty F',
      room: 'Room 102',
      type: ClassType.ELECTIVE,
    },
    {
      section: 'CSE-XX',
      dayOfWeek: 'Friday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectId: subjectByCode['25VA351'],
      facultyName: 'Faculty G',
      room: 'Room 101',
      type: ClassType.WORKSHOP,
    },
  ];

  for (const slot of timetableSlots) {
    await prisma.timetableSlot.upsert({
      where: {
        section_dayOfWeek_periodNumber: {
          section: slot.section,
          dayOfWeek: slot.dayOfWeek,
          periodNumber: slot.periodNumber,
        },
      },
      update: slot,
      create: slot,
    });
  }

  const attendanceSeed = [
    { code: '25CS301', total: 30, present: 26, absent: 4 },
    { code: '25CS302', total: 30, present: 25, absent: 5 },
    { code: '25CS303', total: 30, present: 26, absent: 4 },
    { code: '25HU302', total: 30, present: 25, absent: 5 },
  ];

  for (const a of attendanceSeed) {
    await prisma.attendanceSummary.upsert({
      where: {
        studentId_subjectId: {
          studentId: studentProfile.id,
          subjectId: subjectByCode[a.code],
        },
      },
      update: { total: a.total, present: a.present, absent: a.absent },
      create: {
        studentId: studentProfile.id,
        subjectId: subjectByCode[a.code],
        total: a.total,
        present: a.present,
        absent: a.absent,
        verified: true,
      },
    });
  }

  const existingResults = await prisma.semesterResult.count({
    where: { studentId: studentProfile.id },
  });

  if (existingResults === 0) {
    await prisma.semesterResult.create({
      data: {
        studentId: studentProfile.id,
        semester: 'Semester I',
        academicYear: '2025',
        publishedOn: 'Sample',
        isCurrent: false,
        sgpa: 8.5,
        totalMarks: 1020,
        maxMarks: 1200,
        creditsEarned: 23,
        totalCredits: 23,
        subjects: {
          create: [
            {
              code: '25CS101',
              name: 'Programming in C++',
              total: 88,
              max: 100,
              grade: 'A',
            },
            {
              code: '25AS102',
              name: 'Linear Algebra & Statistics',
              total: 82,
              max: 100,
              grade: 'A',
            },
          ],
        },
      },
    });

    await prisma.semesterResult.create({
      data: {
        studentId: studentProfile.id,
        semester: 'Semester II',
        academicYear: '2025',
        publishedOn: 'Sample',
        isCurrent: false,
        sgpa: 8.7,
        totalMarks: 1044,
        maxMarks: 1200,
        creditsEarned: 23,
        totalCredits: 23,
        subjects: {
          create: [
            {
              code: '25CS201',
              name: 'Data Structure using C++',
              total: 86,
              max: 100,
              grade: 'A',
            },
            {
              code: '25AS201',
              name: 'Applied Physics',
              total: 89,
              max: 100,
              grade: 'A',
            },
          ],
        },
      },
    });

    await prisma.semesterResult.create({
      data: {
        studentId: studentProfile.id,
        semester: 'Semester III',
        academicYear: '2026',
        publishedOn: 'Sample',
        isCurrent: true,
        assessmentLabel: 'Mid Term 1',
        maxMarksPerSubject: 15,
        pendingAssessments: [
          'Mid Term 2',
          'End Term',
          'External',
          'Internal',
          'Lab Marks',
          'SGPA',
        ],
        subjects: {
          create: [
            {
              code: '25CS301',
              name: 'Object Oriented Programming Paradigm',
              obtained: 13,
              max: 15,
            },
            {
              code: '25CS302',
              name: 'Operating System',
              obtained: 12,
              max: 15,
            },
            {
              code: '25CS303',
              name: 'Advanced Data Structure',
              obtained: 12,
              max: 15,
            },
          ],
        },
      },
    });
  }

  const existingEvents = await prisma.academicEvent.count();
  if (existingEvents === 0) {
    await prisma.academicEvent.createMany({
      data: [
        {
          title: 'Mid Term 2 Examinations Begin',
          description: 'Theory internal assessments for Semester III.',
          category: 'EXAM',
          eventDate: new Date('2026-12-15T09:00:00.000Z'),
          location: 'Academic Block',
        },
        {
          title: 'OOP Paradigm Lab Evaluation',
          description: 'Practical viva and project submission for Group G1.',
          category: 'LAB',
          eventDate: new Date('2026-12-19T09:00:00.000Z'),
          location: 'Lab 01',
        },
        {
          title: 'Winter Break',
          description: 'Academic recess between ODD and EVEN semesters.',
          category: 'HOLIDAY',
          eventDate: new Date('2026-12-25T00:00:00.000Z'),
          endDate: new Date('2027-01-03T23:59:59.000Z'),
        },
        {
          title: 'End Semester Practical Exams',
          description: 'External practical schedule for CSE-XX.',
          category: 'EXAM',
          eventDate: new Date('2027-01-08T09:00:00.000Z'),
          location: 'CS Department Labs',
        },
      ],
    });
  }

  const assignmentsSeed = [
    { facultyId: facultyProfile.id, subjectId: subjectByCode['25CS301'], section: 'CSE-XX' },
    { facultyId: facultyProfile.id, subjectId: subjectByCode['25CS302'], section: 'CSE-XX' },
    { facultyId: faculty2Profile.id, subjectId: subjectByCode['25CS303'], section: 'CSE-YY' },
  ];

  for (const assign of assignmentsSeed) {
    await prisma.facultyAssignment.upsert({
      where: {
        facultyId_subjectId_section: {
          facultyId: assign.facultyId,
          subjectId: assign.subjectId,
          section: assign.section,
        },
      },
      update: {},
      create: assign,
    });
  }

  console.log('Seed completed: student@abes.ac.in / faculty@abes.ac.in / faculty2@abes.ac.in / admin@abes.ac.in');
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
