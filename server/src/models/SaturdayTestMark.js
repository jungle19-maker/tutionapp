import mongoose from 'mongoose';

const paperPhotoSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['local', 'cloudinary'], required: true },
    key: { type: String, required: true },
    mimeType: { type: String, required: true },
    originalName: { type: String, default: 'test-paper.jpg' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

/**
 * Isolated Saturday weekly test record per student & test date.
 * - Unique compound index prevents duplicates for the same student and date.
 * - Each student has their own marksObtained, totalMarks, percentage, and papers[]
 *   so marks, question papers, and uploaded images are NEVER shared across students.
 */
const saturdayTestMarkSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    testDate: { type: String, required: true, index: true }, // Canonical YYYY-MM-DD
    marksObtained: { type: Number, default: null, min: 0 }, // null means paper saved, marks not entered yet
    totalMarks: { type: Number, default: 50, min: 1, max: 1000 },
    percentage: { type: Number, default: null, min: 0, max: 100 },
    papers: { type: [paperPhotoSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true }
);

saturdayTestMarkSchema.index({ student: 1, testDate: 1 }, { unique: true });
saturdayTestMarkSchema.index({ testDate: -1 });

export default mongoose.model('SaturdayTestMark', saturdayTestMarkSchema);
