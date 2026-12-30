import mongoose from 'mongoose';

const weeklyTestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    className: { type: String, required: true, trim: true, index: true },
    section: { type: String, default: 'ALL', uppercase: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 80, index: true },
    testDate: { type: String, required: true, index: true }, // YYYY-MM-DD
    maxMarks: { type: Number, required: true, min: 1, max: 1000 },
    topic: { type: String, default: '', trim: true, maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true }
);

weeklyTestSchema.index({ className: 1, section: 1, testDate: -1 });

export default mongoose.model('WeeklyTest', weeklyTestSchema);
