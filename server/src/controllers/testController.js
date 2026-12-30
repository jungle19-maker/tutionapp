import WeeklyTest from '../models/WeeklyTest.js';
import TestResult from '../models/TestResult.js';
import Student from '../models/Student.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { calculatePercentage, calculateGrade, round2 } from '../utils/grades.js';
import { logAudit } from '../utils/audit.js';

export const listTests = asyncHandler(async (req, res) => {
  const { className = 'ALL', section = 'ALL', subject = 'ALL' } = req.query;
  const filter = {};
  if (className && className !== 'ALL') filter.className = className;
  if (section && section !== 'ALL') filter.section = section.toUpperCase();
  if (subject && subject !== 'ALL') filter.subject = subject;

  const tests = await WeeklyTest.find(filter).sort({ testDate: -1, createdAt: -1 });
  const testIds = tests.map((t) => t._id);

  const statsAgg = await TestResult.aggregate([
    { $match: { test: { $in: testIds } } },
    {
      $group: {
        _id: '$test',
        totalEntries: { $sum: 1 },
        absentCount: { $sum: { $cond: ['$isAbsent', 1, 0] } },
        presentCount: { $sum: { $cond: ['$isAbsent', 0, 1] } },
        avgPercentage: {
          $avg: { $cond: ['$isAbsent', null, '$percentage'] },
        },
        highestMarks: {
          $max: { $cond: ['$isAbsent', null, '$marksObtained'] },
        },
        lowestMarks: {
          $min: { $cond: ['$isAbsent', null, '$marksObtained'] },
        },
      },
    },
  ]);

  const statsMap = new Map(statsAgg.map((s) => [s._id.toString(), s]));
  const subjects = await WeeklyTest.distinct('subject');

  const data = tests.map((test) => {
    const st = statsMap.get(test._id.toString());
    return {
      ...test.toJSON(),
      stats: st
        ? {
            totalEntries: st.totalEntries,
            presentCount: st.presentCount,
            absentCount: st.absentCount,
            avgPercentage: st.avgPercentage != null ? round2(st.avgPercentage) : 0,
            highestMarks: st.highestMarks ?? 0,
            lowestMarks: st.lowestMarks ?? 0,
          }
        : {
            totalEntries: 0,
            presentCount: 0,
            absentCount: 0,
            avgPercentage: 0,
            highestMarks: 0,
            lowestMarks: 0,
          },
    };
  });

  return res.json({ success: true, data: { tests: data, subjects: subjects.sort() } });
});

export const createTest = asyncHandler(async (req, res) => {
  const test = await WeeklyTest.create({
    ...req.body,
    createdBy: req.admin._id,
  });

  await logAudit(req, {
    action: 'TEST_CREATED',
    entityType: 'WeeklyTest',
    entityId: test._id,
    summary: `Created weekly test "${test.title}" (${test.subject}, Class ${test.className}-${test.section}, ${test.testDate})`,
  });

  return res.status(201).json({ success: true, data: { test } });
});

export const updateTest = asyncHandler(async (req, res) => {
  const test = await WeeklyTest.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!test) {
    return res.status(404).json({ success: false, message: 'Weekly test not found.' });
  }

  // Recompute existing result percentages/grades if maxMarks, subject, or date changed
  const existing = await TestResult.find({ test: test._id });
  for (const r of existing) {
    const clampedMarks = Math.min(r.marksObtained, test.maxMarks);
    const pct = r.isAbsent ? 0 : calculatePercentage(clampedMarks, test.maxMarks);
    r.marksObtained = r.isAbsent ? 0 : clampedMarks;
    r.maxMarks = test.maxMarks;
    r.subject = test.subject;
    r.testDate = test.testDate;
    r.percentage = pct;
    r.grade = calculateGrade(pct, r.isAbsent);
    await r.save();
  }

  return res.json({ success: true, data: { test } });
});

export const deleteTest = asyncHandler(async (req, res) => {
  const test = await WeeklyTest.findById(req.params.id);
  if (!test) {
    return res.status(404).json({ success: false, message: 'Weekly test not found.' });
  }
  await Promise.all([
    TestResult.deleteMany({ test: test._id }),
    WeeklyTest.findByIdAndDelete(test._id),
  ]);

  await logAudit(req, {
    action: 'TEST_DELETED',
    entityType: 'WeeklyTest',
    entityId: test._id,
    summary: `Deleted weekly test "${test.title}" (${test.testDate})`,
  });

  return res.json({ success: true, message: 'Weekly test deleted.' });
});

export const getTestDetail = asyncHandler(async (req, res) => {
  const test = await WeeklyTest.findById(req.params.id);
  if (!test) {
    return res.status(404).json({ success: false, message: 'Weekly test not found.' });
  }

  const studentFilter = { isActive: true, className: test.className };
  if (test.section && test.section !== 'ALL') {
    studentFilter.section = test.section;
  }

  const [students, results] = await Promise.all([
    Student.find(studentFilter).sort({ section: 1, fullName: 1 }),
    TestResult.find({ test: test._id }).populate('student', 'fullName admissionNumber className section photo'),
  ]);

  const resultMap = new Map(results.map((r) => [r.student?._id?.toString() || r.student.toString(), r]));

  // Find previous test in the same class & subject to show improvement / decline delta
  const prevTest = await WeeklyTest.findOne({
    className: test.className,
    subject: test.subject,
    testDate: { $lt: test.testDate },
  }).sort({ testDate: -1 });

  let prevResultMap = new Map();
  if (prevTest) {
    const prevResults = await TestResult.find({ test: prevTest._id });
    prevResultMap = new Map(prevResults.map((pr) => [pr.student.toString(), pr]));
  }

  const entries = students.map((student) => {
    const current = resultMap.get(student._id.toString()) || null;
    const prev = prevResultMap.get(student._id.toString()) || null;
    let delta = null;
    if (current && !current.isAbsent && prev && !prev.isAbsent) {
      delta = round2(current.percentage - prev.percentage);
    }
    return {
      student,
      result: current,
      previous: prev
        ? { testDate: prev.testDate, percentage: prev.percentage, isAbsent: prev.isAbsent }
        : null,
      delta,
    };
  });

  // Include any inactive students who already had results saved for historical accuracy
  for (const r of results) {
    const sid = r.student?._id?.toString();
    if (sid && !students.some((s) => s._id.toString() === sid)) {
      entries.push({ student: r.student, result: r, previous: null, delta: null });
    }
  }

  return res.json({
    success: true,
    data: {
      test,
      previousTest: prevTest ? { _id: prevTest._id, title: prevTest.title, testDate: prevTest.testDate } : null,
      entries,
    },
  });
});

export const saveTestResults = asyncHandler(async (req, res) => {
  const test = await WeeklyTest.findById(req.params.id);
  if (!test) {
    return res.status(404).json({ success: false, message: 'Weekly test not found.' });
  }

  const { results } = req.body;
  const studentIds = [...new Set(results.map((r) => r.studentId))];
  const students = await Student.find({ _id: { $in: studentIds } }).select('className section');
  const studentMap = new Map(students.map((s) => [s._id.toString(), s]));

  let savedCount = 0;
  for (const item of results) {
    const student = studentMap.get(item.studentId);
    if (!student) continue;

    if (!item.isAbsent && item.marksObtained > test.maxMarks) {
      return res.status(400).json({
        success: false,
        message: `Marks obtained (${item.marksObtained}) cannot exceed max marks (${test.maxMarks}).`,
      });
    }

    const isAbsent = Boolean(item.isAbsent);
    const marksObtained = isAbsent ? 0 : round2(item.marksObtained);
    const percentage = isAbsent ? 0 : calculatePercentage(marksObtained, test.maxMarks);
    const grade = calculateGrade(percentage, isAbsent);

    await TestResult.findOneAndUpdate(
      { test: test._id, student: student._id },
      {
        $set: {
          className: student.className,
          section: student.section,
          subject: test.subject,
          testDate: test.testDate,
          isAbsent,
          marksObtained,
          maxMarks: test.maxMarks,
          percentage,
          grade,
          remark: item.remark || '',
          updatedBy: req.admin._id,
        },
      },
      { upsert: true, new: true }
    );
    savedCount += 1;
  }

  await logAudit(req, {
    action: 'TEST_RESULTS_SAVED',
    entityType: 'WeeklyTest',
    entityId: test._id,
    summary: `Saved ${savedCount} marks entries for "${test.title}"`,
  });

  return res.json({
    success: true,
    message: `Saved marks for ${savedCount} students.`,
    data: { savedCount },
  });
});

export const getTestAnalytics = asyncHandler(async (req, res) => {
  const { className = 'ALL', subject = 'ALL' } = req.query;
  const match = { isAbsent: false };
  if (className && className !== 'ALL') match.className = className;
  if (subject && subject !== 'ALL') match.subject = subject;

  const [subjectPerformance, trendOverTime, allResults] = await Promise.all([
    TestResult.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$subject',
          avgPercentage: { $avg: '$percentage' },
          highest: { $max: '$percentage' },
          lowest: { $min: '$percentage' },
          count: { $sum: 1 },
        },
      },
      { $sort: { avgPercentage: -1 } },
    ]),
    TestResult.aggregate([
      { $match: match },
      {
        $group: {
          _id: { date: '$testDate', subject: '$subject' },
          avgPercentage: { $avg: '$percentage' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
      { $limit: 40 },
    ]),
    TestResult.find(match)
      .populate('student', 'fullName admissionNumber className section')
      .sort({ testDate: 1 }),
  ]);

  // Compute improving vs declining students (compare latest vs previous test per student+subject)
  const byStudentSubject = new Map();
  for (const r of allResults) {
    if (!r.student) continue;
    const key = `${r.student._id}:${r.subject}`;
    if (!byStudentSubject.has(key)) byStudentSubject.set(key, []);
    byStudentSubject.get(key).push(r);
  }

  const improving = [];
  const declining = [];
  for (const list of byStudentSubject.values()) {
    if (list.length < 2) continue;
    const prev = list[list.length - 2];
    const curr = list[list.length - 1];
    const delta = round2(curr.percentage - prev.percentage);
    const item = {
      student: curr.student,
      subject: curr.subject,
      previousPct: prev.percentage,
      currentPct: curr.percentage,
      previousDate: prev.testDate,
      currentDate: curr.testDate,
      delta,
    };
    if (delta >= 5) improving.push(item);
    else if (delta <= -5) declining.push(item);
  }

  improving.sort((a, b) => b.delta - a.delta);
  declining.sort((a, b) => a.delta - b.delta);

  return res.json({
    success: true,
    data: {
      subjectPerformance: subjectPerformance.map((s) => ({
        subject: s._id,
        avgPercentage: round2(s.avgPercentage),
        highest: round2(s.highest),
        lowest: round2(s.lowest),
        count: s.count,
      })),
      trendOverTime: trendOverTime.map((t) => ({
        date: t._id.date,
        subject: t._id.subject,
        avgPercentage: round2(t.avgPercentage),
        count: t.count,
      })),
      improving: improving.slice(0, 10),
      declining: declining.slice(0, 10),
    },
  });
});
