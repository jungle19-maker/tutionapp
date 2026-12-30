import mongoose from 'mongoose';

/**
 * Append-only immutable fee transaction ledger.
 * Payments are never overwritten or deleted; corrections use an explicit REVERSAL entry.
 */
const feePaymentSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    month: { type: String, required: true, index: true }, // Billing month YYYY-MM
    entryType: { type: String, enum: ['PAYMENT', 'REVERSAL'], default: 'PAYMENT', immutable: true },
    reversesPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FeePayment',
      default: null,
      immutable: true,
    },
    amount: { type: Number, required: true, min: 0.01, immutable: true },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer'],
      required: true,
      immutable: true,
    },
    paymentDate: { type: String, required: true, index: true, immutable: true }, // YYYY-MM-DD
    transactionRef: { type: String, default: '', trim: true, maxlength: 100, immutable: true },
    notes: { type: String, default: '', trim: true, maxlength: 300, immutable: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, immutable: true },
    recordedByName: { type: String, default: 'Admin', immutable: true },
    studentSnapshot: {
      fullName: { type: String, required: true },
      admissionNumber: { type: String, required: true },
      className: { type: String, required: true },
      section: { type: String, required: true },
      parentName: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

feePaymentSchema.index({ month: 1, paymentDate: -1 });
feePaymentSchema.index({ student: 1, month: 1, entryType: 1 });

export default mongoose.model('FeePayment', feePaymentSchema);
