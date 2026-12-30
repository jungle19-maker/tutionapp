import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

export async function nextReceiptNumber(paymentMonth) {
  const ym = (paymentMonth || '').replace('-', '').slice(0, 6) || '000000';
  const key = `receipt:${ym}`;
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `RC-${ym}-${String(doc.seq).padStart(4, '0')}`;
}

export default Counter;
