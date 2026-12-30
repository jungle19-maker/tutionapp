import mongoose from 'mongoose';

const teacherRemarkSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    category: {
      type: String,
      enum: ['Academic', 'Attendance', 'Homework', 'Behavior', 'General'],
      default: 'Academic',
    },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    createdByName: { type: String, default: 'Admin' },
  },
  { timestamps: true }
);

teacherRemarkSchema.index({ student: 1, month: -1, createdAt: -1 });

export default mongoose.model('TeacherRemark', teacherRemarkSchema);
