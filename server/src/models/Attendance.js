import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, enum: ['Present', 'Absent', 'Late', null], default: null },
    newStatus: { type: String, enum: ['Present', 'Absent', 'Late'], required: true },
    previousRemark: { type: String, default: '' },
    newRemark: { type: String, default: '' },
    reason: { type: String, default: '', trim: true, maxlength: 250 },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    changedByName: { type: String, default: 'Admin' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    date: { type: String, required: true, index: true }, // Canonical YYYY-MM-DD
    className: { type: String, required: true, trim: true },
    section: { type: String, required: true, uppercase: true, trim: true },
    status: { type: String, enum: ['Present', 'Absent', 'Late'], required: true },
    remark: { type: String, default: '', trim: true, maxlength: 250 },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    auditHistory: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true }
);

// Prevent duplicate attendance records for the same student on the same date
attendanceSchema.index({ student: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1, className: 1, section: 1, status: 1 });

export default mongoose.model('Attendance', attendanceSchema);
