import { z } from 'zod';
import { isValidDateStr, isValidMonthStr } from '../utils/dates.js';

const dateStr = z.string().refine(isValidDateStr, 'Invalid date format (use YYYY-MM-DD)');
const monthStr = z.string().refine(isValidMonthStr, 'Invalid month format (use YYYY-MM)');

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const studentCreateSchema = z.object({
  admissionNumber: z
    .string()
    .trim()
    .min(2, 'Admission number is required')
    .max(40)
    .transform((v) => v.toUpperCase()),
  fullName: z.string().trim().min(2, 'Student full name is required').max(120),
  className: z.string().trim().min(1, 'Class is required').max(30),
  section: z
    .string()
    .trim()
    .optional()
    .default('A')
    .transform((v) => (v || 'A').toUpperCase()),
  schoolName: z.string().trim().min(2, 'School name is required').max(160),
  parentName: z.string().trim().max(120).optional().default('Parent'),
  parentPhone: z
    .string()
    .trim()
    .regex(/^[+\d\s\-()]{7,20}$/, 'Valid parent contact number is required'),
  address: z.string().trim().max(400).optional().default('—'),
  admissionDate: dateStr,
  monthlyFee: z.coerce.number().min(0, 'Monthly fee cannot be negative').max(1000000),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional().default(''),
});

export const studentUpdateSchema = studentCreateSchema.partial();

export const studentStatusSchema = z.object({
  isActive: z.boolean(),
});

export const attendanceBulkSchema = z.object({
  date: dateStr,
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(['Present', 'Absent', 'Late']),
        remark: z.string().trim().max(250).optional().default(''),
        reason: z.string().trim().max(250).optional().default(''),
      })
    )
    .min(1, 'At least one attendance record is required'),
});

export const attendanceUpdateSchema = z.object({
  status: z.enum(['Present', 'Absent', 'Late']),
  remark: z.string().trim().max(250).optional().default(''),
  reason: z.string().trim().min(2, 'Please provide a brief reason for editing attendance').max(250),
});

export const weeklyTestCreateSchema = z.object({
  title: z.string().trim().min(2, 'Test title is required').max(140),
  className: z.string().trim().min(1, 'Class is required').max(30),
  section: z
    .string()
    .trim()
    .optional()
    .default('ALL')
    .transform((v) => (v || 'ALL').toUpperCase()),
  subject: z.string().trim().min(1, 'Subject is required').max(80),
  testDate: dateStr,
  maxMarks: z.coerce.number().positive('Max marks must be greater than 0').max(1000),
  topic: z.string().trim().max(300).optional().default(''),
});

export const testResultsBulkSchema = z.object({
  results: z
    .array(
      z.object({
        studentId: z.string().min(1),
        isAbsent: z.boolean().optional().default(false),
        marksObtained: z.coerce.number().min(0).optional().default(0),
        remark: z.string().trim().max(250).optional().default(''),
      })
    )
    .min(1, 'At least one result is required'),
});

export const feePeriodUpdateSchema = z.object({
  studentId: z.string().min(1),
  month: monthStr,
  amountDue: z.coerce.number().min(0, 'Fee amount cannot be negative').max(1000000),
  dueDate: z.string().optional().default(''),
  note: z.string().trim().max(250).optional().default(''),
});

export const feePaymentCreateSchema = z.object({
  studentId: z.string().min(1, 'Student is required'),
  month: monthStr,
  amount: z.coerce.number().positive('Payment amount must be greater than 0').max(1000000),
  paymentMethod: z.enum(['Cash', 'UPI', 'Bank Transfer']),
  paymentDate: dateStr,
  transactionRef: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

export const feePaymentReverseSchema = z.object({
  reason: z.string().trim().min(4, 'Reason for reversal is required').max(250),
});
