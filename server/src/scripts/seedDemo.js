import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Admin from '../models/Admin.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import WeeklyTest from '../models/WeeklyTest.js';
import TestResult from '../models/TestResult.js';
import FeePeriod from '../models/FeePeriod.js';
import FeePayment from '../models/FeePayment.js';
import { nextReceiptNumber } from '../models/Counter.js';
import Homework from '../models/Homework.js';
import HomeworkStatus from '../models/HomeworkStatus.js';
import TeacherRemark from '../models/TeacherRemark.js';
import { calculateGrade, calculatePercentage } from '../utils/grades.js';

function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fmtDate(d);
}

async function seedDemo() {
  await connectDB();

  const admin = await Admin.findOne({});
  if (!admin) {
    console.error('Please run `npm run seed:admin` first.');
    process.exit(1);
  }

  const existingStudents = await Student.countDocuments();
  if (existingStudents > 0) {
    console.log(`[SeedDemo] Database already has ${existingStudents} students. Skipping demo seed.`);
    await mongoose.connection.close();
    return;
  }

  const currentMonth = fmtDate(new Date()).slice(0, 7);
  const prevMonthDate = new Date();
  prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
  const prevMonth = fmtDate(prevMonthDate).slice(0, 7);

  const studentData = [
    {
      admissionNumber: 'RC2026-001',
      fullName: 'Aarav Sharma',
      className: '10',
      section: 'A',
      schoolName: 'Delhi Public School',
      parentName: 'Rajesh Sharma',
      parentPhone: '9876543210',
      address: '42 Green Park Avenue, Sector 14',
      admissionDate: `${prevMonth}-01`,
      monthlyFee: 2500,
    },
    {
      admissionNumber: 'RC2026-002',
      fullName: 'Ananya Verma',
      className: '10',
      section: 'A',
      schoolName: 'Kendriya Vidyalaya',
      parentName: 'Sunita Verma',
      parentPhone: '9876501122',
      address: '18 Shastri Nagar, Block C',
      admissionDate: `${prevMonth}-01`,
      monthlyFee: 2500,
    },
    {
      admissionNumber: 'RC2026-003',
      fullName: 'Kabir Patel',
      className: '10',
      section: 'A',
      schoolName: 'St. Xavier High School',
      parentName: 'Mahesh Patel',
      parentPhone: '9822011223',
      address: '7 Rose Villa, Civil Lines',
      admissionDate: `${prevMonth}-02`,
      monthlyFee: 2500,
    },
    {
      admissionNumber: 'RC2026-004',
      fullName: 'Meera Nair',
      className: '10',
      section: 'B',
      schoolName: 'Modern Public School',
      parentName: 'Suresh Nair',
      parentPhone: '9811234567',
      address: '115 Lake View Road',
      admissionDate: `${prevMonth}-03`,
      monthlyFee: 2500,
    },
    {
      admissionNumber: 'RC2026-005',
      fullName: 'Rohan Gupta',
      className: '9',
      section: 'A',
      schoolName: 'Delhi Public School',
      parentName: 'Amit Gupta',
      parentPhone: '9899001122',
      address: '29 Model Town Extension',
      admissionDate: `${prevMonth}-01`,
      monthlyFee: 2000,
    },
    {
      admissionNumber: 'RC2026-006',
      fullName: 'Diya Singh',
      className: '9',
      section: 'A',
      schoolName: 'Sacred Heart Convent',
      parentName: 'Vikram Singh',
      parentPhone: '9711223344',
      address: '63 Subhash Marg',
      admissionDate: `${prevMonth}-04`,
      monthlyFee: 2000,
    },
    {
      admissionNumber: 'RC2026-007',
      fullName: 'Arjun Joshi',
      className: '12',
      section: 'A',
      schoolName: 'Ryan International School',
      parentName: 'Prakash Joshi',
      parentPhone: '9845123456',
      address: '88 Saraswati Vihar',
      admissionDate: `${prevMonth}-01`,
      monthlyFee: 3200,
    },
    {
      admissionNumber: 'RC2026-008',
      fullName: 'Priya Kulkarni',
      className: '12',
      section: 'A',
      schoolName: 'National Public School',
      parentName: 'Deepak Kulkarni',
      parentPhone: '9900112233',
      address: '54 Heritage Heights',
      admissionDate: `${prevMonth}-02`,
      monthlyFee: 3200,
    },
    {
      admissionNumber: 'RC2026-009',
      fullName: 'Siddharth Rao',
      className: '8',
      section: 'A',
      schoolName: 'Sunrise Academy',
      parentName: 'Anil Rao',
      parentPhone: '9654321987',
      address: '12 Lotus Colony',
      admissionDate: `${prevMonth}-05`,
      monthlyFee: 1800,
    },
    {
      admissionNumber: 'RC2026-010',
      fullName: 'Kavya Mehta',
      className: '9',
      section: 'B',
      schoolName: 'Kendriya Vidyalaya',
      parentName: 'Ramesh Mehta',
      parentPhone: '9765432109',
      address: '71 Gandhi Chowk',
      admissionDate: `${prevMonth}-06`,
      monthlyFee: 2000,
    },
  ];

  const students = await Student.insertMany(studentData);
  const byAdm = new Map(students.map((s) => [s.admissionNumber, s]));

  // Seed 14 days of attendance
  const attDocs = [];
  for (let i = 13; i >= 0; i -= 1) {
    const dt = daysAgo(i);
    const dayOfWeek = new Date(dt).getDay();
    if (dayOfWeek === 0) continue; // Skip Sundays

    for (const s of students) {
      let status = 'Present';
      if (s.admissionNumber === 'RC2026-003' && i % 3 === 0) status = 'Absent';
      else if (s.admissionNumber === 'RC2026-009' && i % 4 === 1) status = 'Absent';
      else if (s.admissionNumber === 'RC2026-005' && i % 5 === 0) status = 'Late';
      else if (i === 0 && s.admissionNumber === 'RC2026-006') status = 'Absent';

      attDocs.push({
        student: s._id,
        date: dt,
        className: s.className,
        section: s.section,
        status,
        remark: status === 'Absent' ? 'Informed absence' : status === 'Late' ? 'Arrived 10 mins late' : '',
        markedBy: admin._id,
        auditHistory: [
          {
            previousStatus: null,
            newStatus: status,
            previousRemark: '',
            newRemark: '',
            reason: 'Initial daily attendance',
            changedBy: admin._id,
            changedByName: admin.name,
            changedAt: new Date(),
          },
        ],
      });
    }
  }
  await Attendance.insertMany(attDocs);

  // Seed weekly tests & results
  const class10Students = students.filter((s) => s.className === '10');
  const class9Students = students.filter((s) => s.className === '9');
  const class12Students = students.filter((s) => s.className === '12');

  const tests = await WeeklyTest.insertMany([
    {
      title: 'Weekly Quiz 1 – Quadratic Equations',
      className: '10',
      section: 'ALL',
      subject: 'Mathematics',
      testDate: daysAgo(18),
      maxMarks: 50,
      topic: 'Factorization and discriminant',
      createdBy: admin._id,
    },
    {
      title: 'Weekly Quiz 2 – Arithmetic Progressions',
      className: '10',
      section: 'ALL',
      subject: 'Mathematics',
      testDate: daysAgo(5),
      maxMarks: 50,
      topic: 'Nth term and sum of series',
      createdBy: admin._id,
    },
    {
      title: 'Unit Test – Light & Reflection',
      className: '10',
      section: 'ALL',
      subject: 'Science',
      testDate: daysAgo(11),
      maxMarks: 50,
      topic: 'Concave and convex mirrors',
      createdBy: admin._id,
    },
    {
      title: 'Chapter Test – Linear Equations',
      className: '9',
      section: 'ALL',
      subject: 'Mathematics',
      testDate: daysAgo(7),
      maxMarks: 40,
      topic: 'Graphical solutions',
      createdBy: admin._id,
    },
    {
      title: 'Weekly Mock – Electrostatics',
      className: '12',
      section: 'ALL',
      subject: 'Physics',
      testDate: daysAgo(3),
      maxMarks: 70,
      topic: 'Gauss law and electric flux',
      createdBy: admin._id,
    },
  ]);

  const resultDocs = [];
  const pushResult = (test, student, marks, isAbsent = false, remark = '') => {
    const pct = isAbsent ? 0 : calculatePercentage(marks, test.maxMarks);
    resultDocs.push({
      test: test._id,
      student: student._id,
      className: student.className,
      section: student.section,
      subject: test.subject,
      testDate: test.testDate,
      isAbsent,
      marksObtained: isAbsent ? 0 : marks,
      maxMarks: test.maxMarks,
      percentage: pct,
      grade: calculateGrade(pct, isAbsent),
      remark,
      updatedBy: admin._id,
    });
  };

  const c10Scores1 = { 'RC2026-001': 40, 'RC2026-002': 45, 'RC2026-003': 26, 'RC2026-004': 38 };
  const c10Scores2 = { 'RC2026-001': 46, 'RC2026-002': 48, 'RC2026-003': 19, 'RC2026-004': 41 };
  const c10Sci = { 'RC2026-001': 43, 'RC2026-002': 44, 'RC2026-003': 22, 'RC2026-004': 39 };
  for (const s of class10Students) {
    pushResult(tests[0], s, c10Scores1[s.admissionNumber] ?? 35);
    pushResult(tests[1], s, c10Scores2[s.admissionNumber] ?? 38, false, s.admissionNumber === 'RC2026-001' ? 'Great improvement!' : '');
    pushResult(tests[2], s, c10Sci[s.admissionNumber] ?? 36);
  }
  const c9Scores = { 'RC2026-005': 34, 'RC2026-006': 31, 'RC2026-010': 29 };
  for (const s of class9Students) {
    pushResult(tests[3], s, c9Scores[s.admissionNumber] ?? 28);
  }
  const c12Scores = { 'RC2026-007': 64, 'RC2026-008': 59 };
  for (const s of class12Students) {
    pushResult(tests[4], s, c12Scores[s.admissionNumber] ?? 50);
  }
  await TestResult.insertMany(resultDocs);

  // Seed fee periods & payments (mix of paid, partial, unpaid)
  for (const s of students) {
    await FeePeriod.create({
      student: s._id,
      month: currentMonth,
      amountDue: s.monthlyFee,
      dueDate: `${currentMonth}-10`,
      updatedBy: admin._id,
    });
  }

  const recordDemoPay = async (adm, amount, method, dateOffset, ref = '') => {
    const s = byAdm.get(adm);
    const receiptNumber = await nextReceiptNumber(currentMonth);
    await FeePayment.create({
      receiptNumber,
      student: s._id,
      month: currentMonth,
      entryType: 'PAYMENT',
      amount,
      paymentMethod: method,
      paymentDate: daysAgo(dateOffset),
      transactionRef: ref,
      notes: 'Monthly tuition fee',
      recordedBy: admin._id,
      recordedByName: admin.name,
      studentSnapshot: {
        fullName: s.fullName,
        admissionNumber: s.admissionNumber,
        className: s.className,
        section: s.section,
        parentName: s.parentName,
      },
    });
  };

  await recordDemoPay('RC2026-001', 2500, 'UPI', 8, 'UPI-98431209');
  await recordDemoPay('RC2026-002', 2500, 'Bank Transfer', 6, 'NEFT-44551290');
  await recordDemoPay('RC2026-003', 1000, 'Cash', 5, '');
  await recordDemoPay('RC2026-004', 2500, 'UPI', 4, 'UPI-77123491');
  await recordDemoPay('RC2026-005', 2000, 'Cash', 3, '');
  await recordDemoPay('RC2026-007', 3200, 'Bank Transfer', 2, 'IMPS-66321899');
  await recordDemoPay('RC2026-008', 1600, 'UPI', 1, 'UPI-55210087');

  // Seed homework assignments & statuses
  const hw1 = await Homework.create({
    title: 'Ex 5.2 – AP Problems 1 to 10',
    className: '10',
    section: 'ALL',
    subject: 'Mathematics',
    description: 'Solve questions 1 through 10 neatly in your homework notebook and verify answers.',
    assignedDate: daysAgo(3),
    dueDate: daysAgo(1),
    createdBy: admin._id,
  });
  const hw2 = await Homework.create({
    title: 'Ray Diagrams Practice Sheet',
    className: '10',
    section: 'ALL',
    subject: 'Science',
    description: 'Draw all 6 concave mirror ray diagrams with image characteristics.',
    assignedDate: daysAgo(1),
    dueDate: daysAgo(-2),
    createdBy: admin._id,
  });
  const hw3 = await Homework.create({
    title: 'NCERT Ex 4.1 Word Problems',
    className: '9',
    section: 'ALL',
    subject: 'Mathematics',
    description: 'Complete word problems 1-6 from linear equations chapter.',
    assignedDate: daysAgo(2),
    dueDate: daysAgo(0),
    createdBy: admin._id,
  });

  const hwStatusDocs = [];
  for (const s of class10Students) {
    hwStatusDocs.push({
      homework: hw1._id,
      student: s._id,
      status: s.admissionNumber === 'RC2026-003' ? 'Not Completed' : 'Completed',
      remark: s.admissionNumber === 'RC2026-003' ? 'Needs to submit by tomorrow' : 'Well presented',
      completedAt: s.admissionNumber === 'RC2026-003' ? null : new Date(),
      updatedBy: admin._id,
    });
    hwStatusDocs.push({
      homework: hw2._id,
      student: s._id,
      status: s.admissionNumber === 'RC2026-002' ? 'Completed' : 'Not Completed',
      remark: '',
      completedAt: s.admissionNumber === 'RC2026-002' ? new Date() : null,
      updatedBy: admin._id,
    });
  }
  for (const s of class9Students) {
    hwStatusDocs.push({
      homework: hw3._id,
      student: s._id,
      status: s.admissionNumber === 'RC2026-005' ? 'Completed' : 'Not Completed',
      remark: '',
      completedAt: s.admissionNumber === 'RC2026-005' ? new Date() : null,
      updatedBy: admin._id,
    });
  }
  await HomeworkStatus.insertMany(hwStatusDocs);

  // Seed teacher remarks
  await TeacherRemark.insertMany([
    {
      student: byAdm.get('RC2026-001')._id,
      month: currentMonth,
      category: 'Academic',
      text: 'Consistent improvement in Mathematics problem solving. Shows strong grasp of AP concepts.',
      createdBy: admin._id,
      createdByName: admin.name,
    },
    {
      student: byAdm.get('RC2026-003')._id,
      month: currentMonth,
      category: 'Attendance',
      text: 'Irregular attendance is affecting test performance. Parent follow-up recommended.',
      createdBy: admin._id,
      createdByName: admin.name,
    },
  ]);

  console.log(`[SeedDemo] Seeded ${students.length} students, ${attDocs.length} attendance records, ${tests.length} tests, ${resultDocs.length} test results, 7 fee payments, 3 homework assignments.`);
  await mongoose.connection.close();
}

seedDemo().catch((err) => {
  console.error('[SeedDemo] Failed:', err);
  process.exit(1);
});
