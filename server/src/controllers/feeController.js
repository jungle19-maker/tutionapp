import FeePeriod from '../models/FeePeriod.js';
import FeePayment from '../models/FeePayment.js';
import Student from '../models/Student.js';
import { nextReceiptNumber } from '../models/Counter.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getCurrentMonthStr, isValidMonthStr } from '../utils/dates.js';
import { round2 } from '../utils/grades.js';
import { logAudit } from '../utils/audit.js';

function netPaid(payments) {
  return round2(
    payments.reduce((sum, p) => sum + (p.entryType === 'REVERSAL' ? -p.amount : p.amount), 0)
  );
}

export const getFeesDashboard = asyncHandler(async (req, res) => {
  const month = isValidMonthStr(req.query.month) ? req.query.month : getCurrentMonthStr();
  const { className = 'ALL', section = 'ALL', status = 'all' } = req.query;

  const studentFilter = { isActive: true };
  if (className && className !== 'ALL') studentFilter.className = className;
  if (section && section !== 'ALL') studentFilter.section = section.toUpperCase();

  const students = await Student.find(studentFilter).sort({ className: 1, section: 1, fullName: 1 });
  const studentIds = students.map((s) => s._id);

  const [periods, payments, recentPayments] = await Promise.all([
    FeePeriod.find({ student: { $in: studentIds }, month }),
    FeePayment.find({ student: { $in: studentIds }, month }).sort({ paymentDate: -1, createdAt: -1 }),
    FeePayment.find({ month }).sort({ createdAt: -1 }).limit(30),
  ]);

  const periodMap = new Map(periods.map((p) => [p.student.toString(), p]));
  const paymentsByStudent = new Map();
  for (const p of payments) {
    const key = p.student.toString();
    if (!paymentsByStudent.has(key)) paymentsByStudent.set(key, []);
    paymentsByStudent.get(key).push(p);
  }

  let totalExpected = 0;
  let totalCollected = 0;
  let totalPending = 0;
  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;

  let rows = students.map((s) => {
    const period = periodMap.get(s._id.toString());
    const studentPayments = paymentsByStudent.get(s._id.toString()) || [];
    const amountDue = round2(period ? period.amountDue : s.monthlyFee);
    const amountPaid = Math.max(0, netPaid(studentPayments));
    const balance = round2(Math.max(0, amountDue - amountPaid));
    let paymentStatus = 'Unpaid';
    if (amountDue === 0 || balance === 0) paymentStatus = 'Paid';
    else if (amountPaid > 0) paymentStatus = 'Partial';

    totalExpected += amountDue;
    totalCollected += Math.min(amountPaid, amountDue);
    totalPending += balance;
    if (paymentStatus === 'Paid') paidCount += 1;
    else if (paymentStatus === 'Partial') partialCount += 1;
    else unpaidCount += 1;

    return {
      student: s,
      month,
      amountDue,
      amountPaid,
      balance,
      status: paymentStatus,
      dueDate: period?.dueDate || `${month}-10`,
      note: period?.note || '',
      transactionsCount: studentPayments.length,
      lastPaymentDate: studentPayments.find((p) => p.entryType === 'PAYMENT')?.paymentDate || null,
    };
  });

  // Actual gross collected this month across all students (including overpayments if any)
  const monthNetCollected = netPaid(recentPayments.length ? await FeePayment.find({ month }) : []);

  // Breakdown by method for non-reversed payments
  const allMonthTx = await FeePayment.find({ month });
  const methodTotals = { Cash: 0, UPI: 0, 'Bank Transfer': 0 };
  for (const tx of allMonthTx) {
    const sign = tx.entryType === 'REVERSAL' ? -1 : 1;
    methodTotals[tx.paymentMethod] = round2((methodTotals[tx.paymentMethod] || 0) + sign * tx.amount);
  }

  if (status !== 'all') {
    rows = rows.filter((r) => r.status.toLowerCase() === status.toLowerCase());
  }

  return res.json({
    success: true,
    data: {
      month,
      summary: {
        totalExpected: round2(totalExpected),
        totalCollected: round2(monthNetCollected),
        totalPending: round2(totalPending),
        paidCount,
        partialCount,
        unpaidCount,
        collectionRate: totalExpected ? round2((totalCollected / totalExpected) * 100) : 0,
        methodTotals,
      },
      rows,
      recentPayments,
    },
  });
});

export const getStudentFeeLedger = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.studentId);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const [periods, payments] = await Promise.all([
    FeePeriod.find({ student: student._id }).sort({ month: -1 }),
    FeePayment.find({ student: student._id }).sort({ paymentDate: -1, createdAt: -1 }),
  ]);

  const monthSet = new Set([getCurrentMonthStr()]);
  periods.forEach((p) => monthSet.add(p.month));
  payments.forEach((p) => monthSet.add(p.month));

  // Ensure last 6 months appear in the ledger
  const now = new Date();
  for (let i = 0; i < 6; i += 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    if (mStr >= (student.admissionDate || '').slice(0, 7)) {
      monthSet.add(mStr);
    }
  }

  const periodMap = new Map(periods.map((p) => [p.month, p]));
  const paymentsByMonth = new Map();
  for (const p of payments) {
    if (!paymentsByMonth.has(p.month)) paymentsByMonth.set(p.month, []);
    paymentsByMonth.get(p.month).push(p);
  }

  const months = [...monthSet]
    .sort((a, b) => b.localeCompare(a))
    .map((m) => {
      const period = periodMap.get(m);
      const txs = paymentsByMonth.get(m) || [];
      const amountDue = round2(period ? period.amountDue : student.monthlyFee);
      const amountPaid = Math.max(0, netPaid(txs));
      const balance = round2(Math.max(0, amountDue - amountPaid));
      let status = 'Unpaid';
      if (amountDue === 0 || balance === 0) status = 'Paid';
      else if (amountPaid > 0) status = 'Partial';
      return { month: m, amountDue, amountPaid, balance, status, dueDate: period?.dueDate || `${m}-10`, note: period?.note || '' };
    });

  const totalPending = round2(months.reduce((sum, m) => sum + m.balance, 0));
  const totalPaid = round2(netPaid(payments));

  return res.json({
    success: true,
    data: {
      student,
      months,
      payments,
      totals: { totalPaid, totalPending },
    },
  });
});

export const updateFeePeriod = asyncHandler(async (req, res) => {
  const { studentId, month, amountDue, dueDate, note } = req.body;
  const student = await Student.findById(studentId);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  const period = await FeePeriod.findOneAndUpdate(
    { student: studentId, month },
    {
      $set: {
        amountDue: round2(amountDue),
        dueDate: dueDate || `${month}-10`,
        note: note || '',
        updatedBy: req.admin._id,
      },
    },
    { upsert: true, new: true }
  );

  await logAudit(req, {
    action: 'FEE_PERIOD_UPDATED',
    entityType: 'FeePeriod',
    entityId: period._id,
    summary: `Configured fee for ${student.fullName} (${month}) to ₹${amountDue}`,
  });

  return res.json({ success: true, data: { period } });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const { studentId, month, amount, paymentMethod, paymentDate, transactionRef, notes } = req.body;
  const student = await Student.findById(studentId);
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student not found.' });
  }

  // Ensure a FeePeriod snapshot exists for the month so future fee changes don't distort history
  let period = await FeePeriod.findOne({ student: student._id, month });
  if (!period) {
    period = await FeePeriod.create({
      student: student._id,
      month,
      amountDue: student.monthlyFee,
      dueDate: `${month}-10`,
      updatedBy: req.admin._id,
    });
  }

  const receiptNumber = await nextReceiptNumber(month);

  const payment = await FeePayment.create({
    receiptNumber,
    student: student._id,
    month,
    entryType: 'PAYMENT',
    amount: round2(amount),
    paymentMethod,
    paymentDate,
    transactionRef: transactionRef || '',
    notes: notes || '',
    recordedBy: req.admin._id,
    recordedByName: req.admin.name,
    studentSnapshot: {
      fullName: student.fullName,
      admissionNumber: student.admissionNumber,
      className: student.className,
      section: student.section,
      parentName: student.parentName,
    },
  });

  await logAudit(req, {
    action: 'FEE_PAYMENT_RECORDED',
    entityType: 'FeePayment',
    entityId: payment._id,
    summary: `Recorded ₹${payment.amount} (${paymentMethod}) for ${student.fullName} [${receiptNumber}]`,
    meta: { month, receiptNumber, amount: payment.amount, paymentMethod },
  });

  return res.status(201).json({ success: true, data: { payment } });
});

/**
 * Append-only reversal: preserves original transaction intact forever.
 */
export const reversePayment = asyncHandler(async (req, res) => {
  const original = await FeePayment.findById(req.params.id);
  if (!original) {
    return res.status(404).json({ success: false, message: 'Payment transaction not found.' });
  }
  if (original.entryType !== 'PAYMENT') {
    return res.status(400).json({ success: false, message: 'Only payment entries can be reversed.' });
  }

  const existingReversal = await FeePayment.findOne({ reversesPaymentId: original._id });
  if (existingReversal) {
    return res.status(409).json({ success: false, message: 'This payment has already been reversed.' });
  }

  const receiptNumber = await nextReceiptNumber(original.month);
  const reversal = await FeePayment.create({
    receiptNumber,
    student: original.student,
    month: original.month,
    entryType: 'REVERSAL',
    reversesPaymentId: original._id,
    amount: original.amount,
    paymentMethod: original.paymentMethod,
    paymentDate: new Date().toISOString().slice(0, 10),
    transactionRef: original.receiptNumber,
    notes: `REVERSAL of ${original.receiptNumber}: ${req.body.reason}`,
    recordedBy: req.admin._id,
    recordedByName: req.admin.name,
    studentSnapshot: original.studentSnapshot,
  });

  await logAudit(req, {
    action: 'FEE_PAYMENT_REVERSED',
    entityType: 'FeePayment',
    entityId: reversal._id,
    summary: `Reversed payment ${original.receiptNumber} (₹${original.amount}): ${req.body.reason}`,
  });

  return res.status(201).json({ success: true, data: { reversal } });
});

export const listPayments = asyncHandler(async (req, res) => {
  const { month = '', method = 'ALL', search = '' } = req.query;
  const filter = {};
  if (isValidMonthStr(month)) filter.month = month;
  if (method && method !== 'ALL') filter.paymentMethod = method;
  if (search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { receiptNumber: rx },
      { 'studentSnapshot.fullName': rx },
      { 'studentSnapshot.admissionNumber': rx },
      { transactionRef: rx },
    ];
  }

  const payments = await FeePayment.find(filter).sort({ paymentDate: -1, createdAt: -1 }).limit(300);
  const reversedIds = new Set(
    payments.filter((p) => p.entryType === 'REVERSAL' && p.reversesPaymentId).map((p) => p.reversesPaymentId.toString())
  );

  return res.json({
    success: true,
    data: {
      payments: payments.map((p) => ({
        ...p.toJSON(),
        isReversed: reversedIds.has(p._id.toString()),
      })),
    },
  });
});

export const getPaymentReceipt = asyncHandler(async (req, res) => {
  const payment = await FeePayment.findById(req.params.id).populate(
    'student',
    'fullName admissionNumber className section schoolName parentName parentPhone address monthlyFee'
  );
  if (!payment) {
    return res.status(404).json({ success: false, message: 'Payment receipt not found.' });
  }

  const [period, monthPayments] = await Promise.all([
    FeePeriod.findOne({ student: payment.student?._id || payment.student, month: payment.month }),
    FeePayment.find({ student: payment.student?._id || payment.student, month: payment.month }),
  ]);

  const monthDue = round2(period ? period.amountDue : payment.student?.monthlyFee || 0);
  const monthPaid = Math.max(0, netPaid(monthPayments));
  const monthBalance = round2(Math.max(0, monthDue - monthPaid));

  return res.json({
    success: true,
    data: {
      receipt: {
        payment,
        institute: {
          name: 'Rishi Classes',
          tagline: 'Excellence in Academic Coaching',
        },
        billingSummary: {
          month: payment.month,
          monthDue,
          monthPaid,
          monthBalance,
        },
      },
    },
  });
});
