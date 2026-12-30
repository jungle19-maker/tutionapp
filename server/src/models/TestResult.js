import mongoose from 'mongoose';

const testResultSchema = new mongoose.Schema(
  {
    test: { type: mongoose.Schema.Types.ObjectId, ref: 'WeeklyTest', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    className: { type: String, required: true },
    section: { type: String, required: true },
    subject: { type: String, required: true, index: true },
    testDate: { type: String, required: true, index: true }, // YYYY-MM-DD
    isAbsent: { type: Boolean, default: false },
    marksObtained: { type: Number, default: 0, min: 0 },
    maxMarks: { type: Number, required: true, min: 1 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    grade: { type: String, enum: ['A+', 'A', 'B+', 'B', 'C', 'D', 'F', 'AB'], required: true },
    remark: { type: String, default: '', trim: true, maxlength: 250 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true }
);

testResultSchema.index({ test: 1, student: 1 }, { unique: true });
testResultSchema.index({ student: 1, subject: 1, testDate: 1 });

export default mongoose.model('TestResult', testResultSchema);
