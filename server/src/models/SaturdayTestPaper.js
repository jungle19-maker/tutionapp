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

const saturdayTestPaperSchema = new mongoose.Schema(
  {
    testDate: { type: String, required: true, unique: true, index: true }, // Canonical YYYY-MM-DD
    defaultTotalMarks: { type: Number, default: 50, min: 1, max: 1000 },
    papers: { type: [paperPhotoSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('SaturdayTestPaper', saturdayTestPaperSchema);
