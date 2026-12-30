import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import FeePeriod from '../models/FeePeriod.js';
import FeePayment from '../models/FeePayment.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getTodayStr, getCurrentMonthStr } from '../utils/dates.js';
import { round2 } from '../utils/grades.js';

export const getDashboardSummary = asyncHandler(async (_req, res) => {
  const today = getTodayStr();
  const currentMonth = getCurrentMonthStr();

  const [activeStudents, todayAttendance, monthPeriods, monthPayments] = await Promise.all([
    Student.find({ isActive: true }).select('fullName admissionNumber className section monthlyFee photo'),
    Attendance.find({ date: today }).populate('student', 'fullName admissionNumber className section parentPhone photo'),
    FeePeriod.find({ month: currentMonth }),
    FeePayment.find({ month: currentMonth }),
  ]);

  const presentToday = todayAttendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const absentToday = todayAttendance.filter((a) => a.status === 'Absent').length;
  const absentListToday = todayAttendance
    .filter((a) => a.status === 'Absent' && a.student)
    .map((a) => a.student);

  const periodMap = new Map(monthPeriods.map((p) => [p.student.toString(), p.amountDue]));
  const paidByStudent = new Map();
  for (const tx of monthPayments) {
    const signed = tx.entryType === 'REVERSAL' ? -tx.amount : tx.amount;
    const key = tx.student.toString();
    paidByStudent.set(key, (paidByStudent.get(key) || 0) + signed);
  }

  let pendingFeesThisMonth = 0;
  let pendingStudentsCount = 0;
  for (const s of activeStudents) {
    const due = periodMap.has(s._id.toString()) ? periodMap.get(s._id.toString()) : s.monthlyFee;
    const paid = Math.max(0, paidByStudent.get(s._id.toString()) || 0);
    const bal = Math.max(0, due - paid);
    pendingFeesThisMonth += bal;
    if (bal > 0) pendingStudentsCount += 1;
  }

  // Compact 7-day attendance overview
  const last7Dates = [];
  const now = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    last7Dates.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  }
  const recentAtt = await Attendance.find({ date: { $in: last7Dates } }).select('date status');
  const attendanceTrend = last7Dates.map((d) => {
    const list = recentAtt.filter((a) => a.date === d);
    const dt = new Date(`${d}T00:00:00`);
    return {
      date: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
      fullDate: d,
      Present: list.filter((a) => a.status === 'Present' || a.status === 'Late').length,
      Absent: list.filter((a) => a.status === 'Absent').length,
    };
  });

  return res.json({
    success: true,
    data: {
      today,
      currentMonth,
      kpis: {
        totalActiveStudents: activeStudents.length,
        presentToday,
        absentToday,
        markedToday: todayAttendance.length,
        pendingFeesThisMonth: round2(pendingFeesThisMonth),
        pendingStudentsCount,
      },
      absentListToday: absentListToday.slice(0, 8),
      attendanceTrend,
    },
  });
});
