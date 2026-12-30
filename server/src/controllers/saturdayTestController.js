import Student from '../models/Student.js';
import SaturdayTestMark from '../models/SaturdayTestMark.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  getMonthDateRange,
  isValidDateStr,
  isValidMonthStr,
  getCurrentMonthStr,
  getTodayStr,
} from '../utils/dates.js';
import { calculatePercentage, round2 } from '../utils/grades.js';
import {
  saveTestPaperPhoto,
  deleteStudentPhoto,
  getCloudinarySignedPhotoUrl,
  readLocalPhoto,
} from '../utils/imageStorage.js';
import { logAudit } from '../utils/audit.js';

function getLatestSaturdayStr() {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 6 ? 0 : day + 1;
  const sat = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  return `${sat.getFullYear()}-${String(sat.getMonth() + 1).padStart(2, '0')}-${String(sat.getDate()).padStart(2, '0')}`;
}

function isSaturdayDate(dateStr) {
  if (!isValidDateStr(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 6;
}

/**
 * Strictly scopes every photo URL to (studentId, testDate, photoId)
 * so one student's paper image can never be served from another student's record.
 */
function serializeStudentPaper(studentId, date, paper) {
  return {
    _id: paper._id,
    originalName: paper.originalName,
    mimeType: paper.mimeType,
    provider: paper.provider,
    uploadedAt: paper.uploadedAt,
    url: `/api/tests/student/${studentId}/date/${date}/papers/${paper._id}?v=${new Date(
      paper.uploadedAt || Date.now()
    ).getTime()}`,
  };
}

function serializeRecord(rec) {
  if (!rec) return null;
  const sid = rec.student?._id ? rec.student._id.toString() : rec.student.toString();
  return {
    _id: rec._id,
    student: sid,
    testDate: rec.testDate,
    marksObtained: rec.marksObtained,
    totalMarks: rec.totalMarks,
    percentage: rec.percentage,
    papers: (rec.papers || []).map((p) => serializeStudentPaper(sid, rec.testDate, p)),
    updatedAt: rec.updatedAt,
  };
}

function getPerformanceLabel(avgPct, testsTaken) {
  if (!testsTaken || avgPct === null) return 'No Tests';
  if (avgPct >= 85) return 'Excellent';
  if (avgPct >= 70) return 'Very Good';
  if (avgPct >= 55) return 'Good';
  return 'Needs Practice';
}

export const listTestDates = asyncHandler(async (_req, res) => {
  const agg = await SaturdayTestMark.aggregate([
    {
      $project: {
        testDate: 1,
        hasMark: { $cond: [{ $ne: ['$marksObtained', null] }, 1, 0] },
        percentage: 1,
        paperCount: { $size: { $ifNull: ['$papers', []] } },
      },
    },
    {
      $group: {
        _id: '$testDate',
        totalRecords: { $sum: 1 },
        studentsGraded: { $sum: '$hasMark' },
        avgPercentage: { $avg: { $cond: [{ $eq: ['$hasMark', 1] }, '$percentage', null] } },
        paperCount: { $sum: '$paperCount' },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  return res.json({
    success: true,
    data: {
      latestSaturday: getLatestSaturdayStr(),
      dates: agg.map((d) => ({
        testDate: d._id,
        isSaturday: isSaturdayDate(d._id),
        totalRecords: d.totalRecords,
        studentsGraded: d.studentsGraded,
        avgPercentage: d.avgPercentage !== null && d.avgPercentage !== undefined ? round2(d.avgPercentage) : 0,
        paperCount: d.paperCount || 0,
      })),
    },
  });
});

export const getTestSheet = asyncHandler(async (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : getLatestSaturdayStr();
  const className = req.query.className || 'ALL';

  const studentFilter = { isActive: true };
  if (className !== 'ALL') studentFilter.className = className;

  const [students, records] = await Promise.all([
    Student.find(studentFilter).sort({ className: 1, section: 1, fullName: 1 }),
    SaturdayTestMark.find({ testDate: date }),
  ]);

  const recordMap = new Map(records.map((r) => [r.student.toString(), r]));

  const rows = students.map((student) => ({
    student,
    record: serializeRecord(recordMap.get(student._id.toString()) || null),
  }));

  const gradedCount = rows.filter((r) => r.record && r.record.marksObtained !== null).length;
  const totalPapers = rows.reduce((sum, r) => sum + (r.record?.papers?.length || 0), 0);

  return res.json({
    success: true,
    data: {
      date,
      isSaturday: isSaturdayDate(date),
      summary: { totalStudents: students.length, gradedCount, totalPapers },
      rows,
    },
  });
});

/**
 * Save or update an individual student's marks & maxMarks for a Saturday date.
 * Never touches papers[] or any other student's record.
 */
export const saveIndividualMark = asyncHandler(async (req, res) => {
  const { studentId, date } = req.params;
  if (!isValidDateStr(date)) {
    return res.status(400).json({ success: false, message: 'Valid test date (YYYY-MM-DD) is required.' });
  }

  const student = await Student.findById(studentId).select('fullName admissionNumber');
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const total = Number(req.body.totalMarks);
  if (Number.isNaN(total) || total <= 0 || total > 1000) {
    return res.status(400).json({ success: false, message: 'Maximum marks must be between 1 and 1000.' });
  }

  const rawMarks = req.body.marksObtained;
  let obtained = null;
  let percentage = null;

  if (rawMarks !== '' && rawMarks !== null && rawMarks !== undefined) {
    obtained = Number(rawMarks);
    if (Number.isNaN(obtained) || obtained < 0 || obtained > total) {
      return res.status(400).json({
        success: false,
        message: `Marks obtained must be between 0 and ${total}.`,
      });
    }
    obtained = round2(obtained);
    percentage = calculatePercentage(obtained, total);
  }

  const doc = await SaturdayTestMark.findOneAndUpdate(
    { student: studentId, testDate: date },
    {
      $set: {
        marksObtained: obtained,
        totalMarks: round2(total),
        percentage,
        updatedBy: req.admin._id,
      },
      $setOnInsert: { papers: [] },
    },
    { upsert: true, new: true }
  );

  await logAudit(req, {
    action: 'STUDENT_SATURDAY_MARK_SAVED',
    entityType: 'SaturdayTestMark',
    entityId: doc._id,
    summary: `Saved test mark for ${student.fullName} on ${date}: ${obtained !== null ? `${obtained}/${total}` : `Max ${total}`}`,
  });

  return res.json({
    success: true,
    message: `Saved test record for ${student.fullName}.`,
    data: { record: serializeRecord(doc) },
  });
});

export const deleteIndividualRecord = asyncHandler(async (req, res) => {
  const { studentId, date } = req.params;
  const doc = await SaturdayTestMark.findOne({ student: studentId, testDate: date });
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Test record not found.' });
  }

  for (const paper of doc.papers || []) {
    await deleteStudentPhoto(paper.toObject ? paper.toObject() : paper);
  }
  await SaturdayTestMark.findByIdAndDelete(doc._id);

  await logAudit(req, {
    action: 'STUDENT_SATURDAY_RECORD_DELETED',
    entityType: 'SaturdayTestMark',
    entityId: doc._id,
    summary: `Deleted Saturday test record for student ${studentId} on ${date}`,
  });

  return res.json({ success: true, message: 'Student test record deleted.' });
});

export const uploadStudentPapers = asyncHandler(async (req, res) => {
  const { studentId, date } = req.params;
  if (!isValidDateStr(date)) {
    return res.status(400).json({ success: false, message: 'Invalid test date.' });
  }

  const student = await Student.findById(studentId).select('fullName');
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const files = req.files || [];
  if (!files.length) {
    return res.status(400).json({ success: false, message: 'Please select at least one JPG, PNG, or WEBP photo.' });
  }

  const savedPhotos = [];
  for (const file of files) {
    const saved = await saveTestPaperPhoto(file.buffer, file.originalname);
    savedPhotos.push(saved);
  }

  const doc = await SaturdayTestMark.findOneAndUpdate(
    { student: studentId, testDate: date },
    {
      $push: { papers: { $each: savedPhotos } },
      $setOnInsert: { marksObtained: null, totalMarks: 50, percentage: null },
      $set: { updatedBy: req.admin._id },
    },
    { upsert: true, new: true }
  );

  await logAudit(req, {
    action: 'STUDENT_PAPER_UPLOADED',
    entityType: 'SaturdayTestMark',
    entityId: doc._id,
    summary: `Uploaded ${savedPhotos.length} paper photo(s) for ${student.fullName} on ${date}`,
  });

  return res.status(201).json({
    success: true,
    message: `Uploaded ${savedPhotos.length} photo(s) for ${student.fullName}.`,
    data: { record: serializeRecord(doc) },
  });
});

export const replaceStudentPaper = asyncHandler(async (req, res) => {
  const { studentId, date, photoId } = req.params;
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please select a replacement image.' });
  }

  const doc = await SaturdayTestMark.findOne({ student: studentId, testDate: date });
  const paper = doc?.papers?.id(photoId);
  if (!paper) {
    return res.status(404).json({ success: false, message: 'Photo not found for this student.' });
  }

  const oldPaper = paper.toObject();
  const newPaper = await saveTestPaperPhoto(req.file.buffer, req.file.originalname);

  paper.provider = newPaper.provider;
  paper.key = newPaper.key;
  paper.mimeType = newPaper.mimeType;
  paper.originalName = newPaper.originalName;
  paper.uploadedAt = new Date();
  doc.updatedBy = req.admin._id;
  await doc.save();

  await deleteStudentPhoto(oldPaper);

  return res.json({
    success: true,
    message: 'Photo replaced.',
    data: { record: serializeRecord(doc) },
  });
});

export const deleteStudentPaper = asyncHandler(async (req, res) => {
  const { studentId, date, photoId } = req.params;
  const doc = await SaturdayTestMark.findOne({ student: studentId, testDate: date });
  const paper = doc?.papers?.id(photoId);
  if (!paper) {
    return res.status(404).json({ success: false, message: 'Photo not found for this student.' });
  }

  const oldPaper = paper.toObject();
  paper.deleteOne();
  doc.updatedBy = req.admin._id;
  await doc.save();

  await deleteStudentPhoto(oldPaper);

  return res.json({
    success: true,
    message: 'Photo deleted.',
    data: { record: serializeRecord(doc) },
  });
});

export const getStudentPaperPhoto = asyncHandler(async (req, res) => {
  const { studentId, date, photoId } = req.params;
  const doc = await SaturdayTestMark.findOne({ student: studentId, testDate: date });
  const paper = doc?.papers?.id(photoId);
  if (!paper) {
    return res.status(404).json({ success: false, message: 'Photo not found.' });
  }

  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (paper.provider === 'cloudinary') {
    return res.redirect(302, getCloudinarySignedPhotoUrl(paper.key));
  }

  try {
    const buffer = await readLocalPhoto(paper.key);
    res.setHeader('Content-Type', paper.mimeType || 'image/jpeg');
    return res.send(buffer);
  } catch {
    return res.status(404).json({ success: false, message: 'Photo file missing.' });
  }
});

export const getMonthlyReport = asyncHandler(async (req, res) => {
  const month = isValidMonthStr(req.query.month) ? req.query.month : getCurrentMonthStr();
  const className = req.query.className || 'ALL';
  const { startDate, endDate } = getMonthDateRange(month);

  const studentFilter = { isActive: true };
  if (className !== 'ALL') studentFilter.className = className;

  const [students, records] = await Promise.all([
    Student.find(studentFilter).sort({ className: 1, section: 1, fullName: 1 }),
    SaturdayTestMark.find({ testDate: { $gte: startDate, $lte: endDate } }).sort({ testDate: 1 }),
  ]);

  const testDates = [...new Set(records.map((r) => r.testDate))].sort((a, b) => a.localeCompare(b));

  const byStudent = new Map();
  for (const r of records) {
    const sid = r.student.toString();
    if (!byStudent.has(sid)) byStudent.set(sid, new Map());
    byStudent.get(sid).set(r.testDate, r);
  }

  const reports = students.map((student) => {
    const sid = student._id.toString();
    const sMap = byStudent.get(sid) || new Map();

    // Missing test records (or paper-only records without marks yet) are NEVER treated as zero!
    const tests = testDates.map((d) => {
      const rec = sMap.get(d);
      if (!rec) {
        return {
          testDate: d,
          taken: false,
          marksObtained: null,
          totalMarks: null,
          percentage: null,
          papers: [],
        };
      }
      const hasMarks = rec.marksObtained !== null && rec.marksObtained !== undefined;
      return {
        testDate: d,
        taken: hasMarks,
        marksObtained: hasMarks ? rec.marksObtained : null,
        totalMarks: rec.totalMarks,
        percentage: hasMarks ? rec.percentage : null,
        papers: (rec.papers || []).map((p) => serializeStudentPaper(sid, d, p)),
      };
    });

    const takenList = tests.filter((t) => t.taken);
    const testsTaken = takenList.length;

    const totalObtained = testsTaken ? round2(takenList.reduce((s, t) => s + t.marksObtained, 0)) : 0;
    const totalMaxMarks = testsTaken ? round2(takenList.reduce((s, t) => s + t.totalMarks, 0)) : 0;
    const avgPercentage = testsTaken
      ? round2(takenList.reduce((s, t) => s + t.percentage, 0) / testsTaken)
      : null;

    let highest = null;
    let lowest = null;
    if (testsTaken > 0) {
      highest = takenList.reduce((best, cur) => (cur.percentage > best.percentage ? cur : best), takenList[0]);
      lowest = takenList.reduce((worst, cur) => (cur.percentage < worst.percentage ? cur : worst), takenList[0]);
    }

    const totalPaperPhotos = tests.reduce((sum, t) => sum + (t.papers?.length || 0), 0);

    return {
      student,
      month,
      tests,
      testsTaken,
      totalTestsInMonth: testDates.length,
      totalObtained,
      totalMaxMarks,
      avgPercentage,
      highestMarks: highest
        ? { marksObtained: highest.marksObtained, totalMarks: highest.totalMarks, percentage: highest.percentage, testDate: highest.testDate }
        : null,
      lowestMarks: lowest
        ? { marksObtained: lowest.marksObtained, totalMarks: lowest.totalMarks, percentage: lowest.percentage, testDate: lowest.testDate }
        : null,
      totalPaperPhotos,
      performance: getPerformanceLabel(avgPercentage, testsTaken),
    };
  });

  return res.json({
    success: true,
    data: {
      month,
      today: getTodayStr(),
      testDates,
      reports,
    },
  });
});

export const getStudentSaturdayTests = asyncHandler(async (req, res) => {
  const records = await SaturdayTestMark.find({ student: req.params.studentId }).sort({ testDate: -1 });
  return res.json({
    success: true,
    data: {
      results: records.map((r) => serializeRecord(r)),
    },
  });
});
