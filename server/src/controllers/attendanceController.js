import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getMonthDateRange, getTodayStr, isValidDateStr, isValidMonthStr } from '../utils/dates.js';
import { round2 } from '../utils/grades.js';
import { logAudit } from '../utils/audit.js';

export const getAttendanceSheet = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : getTodayStr();
  const { className = 'ALL', section = 'ALL' } = req.query;

  const studentFilter = { isActive: true };
  if (className && className !== 'ALL') studentFilter.className = className;
  if (section && section !== 'ALL') studentFilter.section = section.toUpperCase();

  const students = await Student.find(studentFilter).sort({ className: 1, section: 1, fullName: 1 });
  const studentIds = students.map((s) => s._id);

  const existing = await Attendance.find({
    date,
    student: { $in: studentIds },
  });

  const existingMap = new Map(existing.map((rec) => [rec.student.toString(), rec]));

  const rows = students.map((s) => {
    const rec = existingMap.get(s._id.toString()) || null;
    return {
      student: s,
      attendance: rec
        ? {
            _id: rec._id,
            status: rec.status,
            remark: rec.remark,
            auditCount: rec.auditHistory?.length || 0,
            auditHistory: rec.auditHistory || [],
            updatedAt: rec.updatedAt,
          }
        : null,
    };
  });

  const summary = {
    totalStudents: students.length,
    marked: existing.length,
    unmarked: Math.max(0, students.length - existing.length),
    present: existing.filter((r) => r.status === 'Present').length,
    absent: existing.filter((r) => r.status === 'Absent').length,
    late: existing.filter((r) => r.status === 'Late').length,
  };

  return res.json({ success: true, data: { date, rows, summary } });
});

export const saveBulkAttendance = asyncHandler(async (req, res) => {
  const { date, records } = req.body;
  const studentIds = [...new Set(records.map((r) => r.studentId))];

  const [students, existingRecords] = await Promise.all([
    Student.find({ _id: { $in: studentIds } }).select('fullName admissionNumber className section'),
    Attendance.find({ date, student: { $in: studentIds } }),
  ]);

  const studentMap = new Map(students.map((s) => [s._id.toString(), s]));
  const existingMap = new Map(existingRecords.map((a) => [a.student.toString(), a]));

  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;

  for (const item of records) {
    const student = studentMap.get(item.studentId);
    if (!student) continue;

    const current = existingMap.get(item.studentId);
    if (!current) {
      await Attendance.create({
        student: student._id,
        date,
        className: student.className,
        section: student.section,
        status: item.status,
        remark: item.remark || '',
        markedBy: req.admin._id,
        auditHistory: [
          {
            previousStatus: null,
            newStatus: item.status,
            previousRemark: '',
            newRemark: item.remark || '',
            reason: item.reason || 'Initial attendance entry',
            changedBy: req.admin._id,
            changedByName: req.admin.name,
            changedAt: new Date(),
          },
        ],
      });
      createdCount += 1;
    } else if (current.status !== item.status || (current.remark || '') !== (item.remark || '')) {
      current.auditHistory.push({
        previousStatus: current.status,
        newStatus: item.status,
        previousRemark: current.remark || '',
        newRemark: item.remark || '',
        reason: item.reason || 'Updated via attendance sheet',
        changedBy: req.admin._id,
        changedByName: req.admin.name,
        changedAt: new Date(),
      });
      current.status = item.status;
      current.remark = item.remark || '';
      current.className = student.className;
      current.section = student.section;
      current.markedBy = req.admin._id;
      await current.save();
      updatedCount += 1;
    } else {
      unchangedCount += 1;
    }
  }

  await logAudit(req, {
    action: 'ATTENDANCE_SAVED',
    entityType: 'Attendance',
    summary: `Saved attendance for ${date}: ${createdCount} new, ${updatedCount} edited, ${unchangedCount} unchanged`,
    meta: { date, createdCount, updatedCount, unchangedCount },
  });

  return res.json({
    success: true,
    message: `Attendance saved (${createdCount} marked, ${updatedCount} updated).`,
    data: { date, createdCount, updatedCount, unchangedCount },
  });
});

export const editAttendanceRecord = asyncHandler(async (req, res) => {
  const { status, remark, reason } = req.body;
  const record = await Attendance.findById(req.params.id).populate('student', 'fullName admissionNumber');
  if (!record) {
    return res.status(404).json({ success: false, message: 'Attendance record not found.' });
  }

  record.auditHistory.push({
    previousStatus: record.status,
    newStatus: status,
    previousRemark: record.remark || '',
    newRemark: remark || '',
    reason,
    changedBy: req.admin._id,
    changedByName: req.admin.name,
    changedAt: new Date(),
  });
  record.status = status;
  record.remark = remark || '';
  record.markedBy = req.admin._id;
  await record.save();

  await logAudit(req, {
    action: 'ATTENDANCE_EDITED',
    entityType: 'Attendance',
    entityId: record._id,
    summary: `Edited attendance for ${record.student?.fullName} on ${record.date} -> ${status} (${reason})`,
  });

  return res.json({ success: true, data: { attendance: record } });
});

export const getMonthlyAttendance = asyncHandler(async (req, res) => {
  const month = isValidMonthStr(req.query.month) ? req.query.month : getTodayStr().slice(0, 7);
  const { className = 'ALL', section = 'ALL', studentId = '' } = req.query;
  const { startDate, endDate, daysInMonth } = getMonthDateRange(month);

  const studentFilter = {};
  if (studentId) {
    studentFilter._id = studentId;
  } else {
    studentFilter.isActive = true;
    if (className && className !== 'ALL') studentFilter.className = className;
    if (section && section !== 'ALL') studentFilter.section = section.toUpperCase();
  }

  const students = await Student.find(studentFilter).sort({ className: 1, section: 1, fullName: 1 });
  const records = await Attendance.find({
    student: { $in: students.map((s) => s._id) },
    date: { $gte: startDate, $lte: endDate },
  }).sort({ date: 1 });

  const byStudent = new Map();
  for (const r of records) {
    const key = r.student.toString();
    if (!byStudent.has(key)) byStudent.set(key, []);
    byStudent.get(key).push(r);
  }

  const rows = students.map((s) => {
    const list = byStudent.get(s._id.toString()) || [];
    const days = {};
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const rec of list) {
      days[rec.date] = {
        _id: rec._id,
        status: rec.status,
        remark: rec.remark,
        auditHistory: rec.auditHistory || [],
      };
      if (rec.status === 'Present') present += 1;
      else if (rec.status === 'Absent') absent += 1;
      else if (rec.status === 'Late') late += 1;
    }
    const total = present + absent + late;
    const percentage = total ? round2(((present + late) / total) * 100) : 0;

    return {
      student: s,
      days,
      stats: { present, absent, late, total, percentage },
    };
  });

  // Daily aggregates for calendar heatmap/summary
  const dailySummary = {};
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateKey = `${month}-${String(d).padStart(2, '0')}`;
    dailySummary[dateKey] = { present: 0, absent: 0, late: 0, total: 0 };
  }
  for (const rec of records) {
    if (!dailySummary[rec.date]) continue;
    dailySummary[rec.date].total += 1;
    if (rec.status === 'Present') dailySummary[rec.date].present += 1;
    else if (rec.status === 'Absent') dailySummary[rec.date].absent += 1;
    else if (rec.status === 'Late') dailySummary[rec.date].late += 1;
  }

  return res.json({
    success: true,
    data: { month, startDate, endDate, daysInMonth, rows, dailySummary },
  });
});

export const getAbsentStudents = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : getTodayStr();
  const { className = 'ALL', section = 'ALL' } = req.query;

  const filter = { date, status: 'Absent' };
  if (className && className !== 'ALL') filter.className = className;
  if (section && section !== 'ALL') filter.section = section.toUpperCase();

  const records = await Attendance.find(filter)
    .populate('student', 'fullName admissionNumber className section parentName parentPhone photo isActive')
    .sort({ className: 1, section: 1 });

  return res.json({
    success: true,
    data: {
      date,
      absents: records.filter((r) => r.student),
    },
  });
});

export const getStudentAttendanceHistory = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const { month = '' } = req.query;
  const filter = { student: studentId };
  if (isValidMonthStr(month)) {
    const { startDate, endDate } = getMonthDateRange(month);
    filter.date = { $gte: startDate, $lte: endDate };
  }

  const records = await Attendance.find(filter).sort({ date: -1 });
  const present = records.filter((r) => r.status === 'Present').length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  const late = records.filter((r) => r.status === 'Late').length;
  const total = records.length;
  const percentage = total ? round2(((present + late) / total) * 100) : 0;

  return res.json({
    success: true,
    data: {
      records,
      stats: { present, absent, late, total, percentage },
    },
  });
});
