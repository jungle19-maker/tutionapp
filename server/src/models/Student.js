import mongoose from 'mongoose';

const photoSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['none', 'local', 'cloudinary'], default: 'none' },
    key: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    originalName: { type: String, default: '' },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    admissionNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120, index: true },
    className: { type: String, required: true, trim: true, maxlength: 30, index: true },
    section: { type: String, required: true, uppercase: true, trim: true, maxlength: 10, index: true },
    schoolName: { type: String, required: true, trim: true, maxlength: 160 },
    parentName: { type: String, required: true, trim: true, maxlength: 120 },
    parentPhone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 400 },
    admissionDate: { type: String, required: true }, // YYYY-MM-DD
    monthlyFee: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    photo: { type: photoSchema, default: () => ({}) },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.hasPhoto = ret.photo?.provider && ret.photo.provider !== 'none';
        ret.photoUrl = ret.hasPhoto
          ? `/api/students/${ret._id}/photo?v=${ret.photo?.updatedAt ? new Date(ret.photo.updatedAt).getTime() : 1}`
          : null;
        return ret;
      },
    },
  }
);

studentSchema.index({ fullName: 'text', admissionNumber: 'text', parentName: 'text', schoolName: 'text' });
studentSchema.index({ className: 1, section: 1, isActive: 1 });

export default mongoose.model('Student', studentSchema);
