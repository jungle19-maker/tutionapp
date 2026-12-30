import mongoose from 'mongoose';

const feePeriodSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    amountDue: { type: Number, required: true, min: 0 },
    dueDate: { type: String, default: '' }, // YYYY-MM-DD
    note: { type: String, default: '', trim: true, maxlength: 250 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true }
);

feePeriodSchema.index({ student: 1, month: 1 }, { unique: true });

export default mongoose.model('FeePeriod', feePeriodSchema);
