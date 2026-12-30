import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import TestResult from '../models/TestResult.js';
import SaturdayTestMark from '../models/SaturdayTestMark.js';
import FeePayment from '../models/FeePayment.js';
import FeePeriod from '../models/FeePeriod.js';
import TeacherRemark from '../models/TeacherRemark.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  saveStudentPhoto,
  deleteStudentPhoto,
  getCloudinarySignedPhotoUrl,
  readLocalPhoto,
} from '../utils/imageStorage.js';
import { logAudit } from '../utils/audit.js';
import { getCurrentMonthStr } from '../utils/dates.js';
import { round2 } from '../utils/grades.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const getStudentMeta = asyncHandler(async (_req, res) => {
  const [classes, sections, activeCount, totalCount] = await Promise.all([
    Student.distinct('className'),
    Student.distinct('section'),
    Student.countDocuments({ isActive: true }),
    Student.countDocuments({}),
  ]);

  return res.json({
    success: true,
    data: {
      classes: classes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      sections: sections.sort(),
      activeCount,
      totalCount,
    },
  });
});

export const listStudents = asyncHandler(async (req, res) => {
  const { search = '', className = '', section = '', status = 'all', page = 1, limit = 100 } = req.query;
  const filter = {};

  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ fullName: rx }, { admissionNumber: rx }, { parentName: rx }, { schoolName: rx }];
  }
  if (className && className !== 'ALL') filter.className = className;
  if (section && section !== 'ALL') filter.section = section.toUpperCase();
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 100));
  const skip = (pageNum - 1) * limitNum;

  const [students, total] = await Promise.all([
    Student.find(filter)
      .sort({ isActive: -1, className: 1, section: 1, fullName: 1 })
      .skip(skip)
      .limit(limitNum),
    Student.countDocuments(filter),
  ]);

  return res.json({
    success: true,
    data: {
      students,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    },
  });
});

export const getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }
  return res.json({ success: true, data: { student } });
});

export const createStudent = asyncHandler(async (req, res) => {
  const student = await Student.create(req.body);
  await logAudit(req, {
    action: 'STUDENT_CREATED',
    entityType: 'Student',
    entityId: student._id,
    summary: `Added student ${student.fullName} (${student.admissionNumber}) - Class ${student.className}-${student.section}`,
  });
  return res.status(201).json({ success: true, data: { student } });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }
  await logAudit(req, {
    action: 'STUDENT_UPDATED',
    entityType: 'Student',
    entityId: student._id,
    summary: `Updated student ${student.fullName} (${student.admissionNumber})`,
  });
  return res.json({ success: true, data: { student } });
});

export const updateStudentStatus = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true }
  );
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }
  await logAudit(req, {
    action: student.isActive ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED',
    entityType: 'Student',
    entityId: student._id,
    summary: `Marked student ${student.fullName} as ${student.isActive ? 'Active' : 'Inactive'}`,
  });
  return res.json({ success: true, data: { student } });
});

export const deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const paymentCount = await FeePayment.countDocuments({ student: student._id });
  if (paymentCount > 0) {
    return res.status(409).json({
      success: false,
      message:
        'This student has fee payment records and cannot be deleted to preserve payment history. Please mark them Inactive instead.',
    });
  }

  await deleteStudentPhoto(student.photo);
  await Promise.all([
    Attendance.deleteMany({ student: student._id }),
    TestResult.deleteMany({ student: student._id }),
    FeePeriod.deleteMany({ student: student._id }),
    TeacherRemark.deleteMany({ student: student._id }),
    Student.findByIdAndDelete(student._id),
  ]);

  await logAudit(req, {
    action: 'STUDENT_DELETED',
    entityType: 'Student',
    entityId: student._id,
    summary: `Deleted student ${student.fullName} (${student.admissionNumber})`,
  });

  return res.json({ success: true, message: 'Student deleted successfully.' });
});

export const uploadPhoto = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please select an image file.' });
  }

  const student = await Student.findById(req.params.id);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const oldPhoto = student.photo?.toObject ? student.photo.toObject() : student.photo;
  const newPhoto = await saveStudentPhoto(req.file.buffer, req.file.originalname);

  student.photo = newPhoto;
  await student.save();
  await deleteStudentPhoto(oldPhoto);

  await logAudit(req, {
    action: 'STUDENT_PHOTO_UPLOADED',
    entityType: 'Student',
    entityId: student._id,
    summary: `Updated profile photo for ${student.fullName} (${newPhoto.provider})`,
  });

  return res.json({ success: true, data: { student } });
});

export const removePhoto = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  await deleteStudentPhoto(student.photo);
  student.photo = { provider: 'none', key: '', mimeType: '', originalName: '', updatedAt: null };
  await student.save();

  return res.json({ success: true, data: { student } });
});

export const getPhoto = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id).select('photo');
  if (!student || !student.photo || student.photo.provider === 'none' || !student.photo.key) {
    return res.status(404).json({ success: false, message: 'Photo not found.' });
  }

  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (student.photo.provider === 'cloudinary') {
    const signedUrl = getCloudinarySignedPhotoUrl(student.photo.key);
    return res.redirect(302, signedUrl);
  }

  try {
    const buffer = await readLocalPhoto(student.photo.key);
    res.setHeader('Content-Type', student.photo.mimeType || 'image/jpeg');
    return res.send(buffer);
  } catch {
    return res.status(404).json({ success: false, message: 'Photo file missing.' });
  }
});

/**
 * Returns student profile + compact summary + testResults for the 4-tab profile page.
 */
export const getStudentOverview = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const currentMonth = getCurrentMonthStr();
  const [attRecords, saturdayTests, feePeriod, monthPayments] = await Promise.all([
    Attendance.find({ student: student._id }).sort({ date: -1 }).select('status date'),
    SaturdayTestMark.find({ student: student._id }).sort({ testDate: 1 }),
    FeePeriod.findOne({ student: student._id, month: currentMonth }),
    FeePayment.find({ student: student._id, month: currentMonth }),
  ]);

  const attTotal = attRecords.length;
  const attPresent = attRecords.filter((r) => r.status === 'Present').length;
  const attLate = attRecords.filter((r) => r.status === 'Late').length;
  const attAbsent = attRecords.filter((r) => r.status === 'Absent').length;
  const attendancePct = attTotal ? round2(((attPresent + attLate) / attTotal) * 100) : 0;

  const validSatTests = saturdayTests.filter((r) => r.marksObtained !== null && r.marksObtained !== undefined);
  const avgScore = validSatTests.length
    ? round2(validSatTests.reduce((sum, r) => sum + r.percentage, 0) / validSatTests.length)
    : 0;

  const currentMonthDue = feePeriod ? feePeriod.amountDue : student.monthlyFee;
  const currentMonthPaid = round2(
    monthPayments.reduce((sum, p) => sum + (p.entryType === 'REVERSAL' ? -p.amount : p.amount), 0)
  );
  const currentMonthPending = round2(Math.max(0, currentMonthDue - currentMonthPaid));

  const sid = student._id.toString();
  const serializedSatTests = saturdayTests.map((r) => ({
    _id: r._id,
    testDate: r.testDate,
    marksObtained: r.marksObtained,
    totalMarks: r.totalMarks,
    percentage: r.percentage,
    papers: (r.papers || []).map((p) => ({
      _id: p._id,
      originalName: p.originalName,
      mimeType: p.mimeType,
      url: `/api/tests/student/${sid}/date/${r.testDate}/papers/${p._id}?v=${new Date(p.uploadedAt || Date.now()).getTime()}`,
    })),
  }));

  return res.json({
    success: true,
    data: {
      student,
      saturdayTests: serializedSatTests,
      summary: {
        attendancePct,
        attTotal,
        attPresent,
        attLate,
        attAbsent,
        avgScore,
        testsTaken: validSatTests.length,
        currentMonth,
        currentMonthDue,
        currentMonthPaid,
        currentMonthPending,
      },
    },
  });
});
