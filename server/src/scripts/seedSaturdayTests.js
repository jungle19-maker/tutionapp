import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Admin from '../models/Admin.js';
import Student from '../models/Student.js';
import SaturdayTestPaper from '../models/SaturdayTestPaper.js';
import SaturdayTestMark from '../models/SaturdayTestMark.js';
import { calculatePercentage } from '../utils/grades.js';

function getRecentSaturdays(count = 3) {
  const now = new Date();
  const day = now.getDay();
  const backToSat = day === 6 ? 0 : day + 1;
  const list = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - backToSat - i * 7);
    if (d.getMonth() !== now.getMonth()) continue;
    list.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  }
  return list;
}

async function seed() {
  await connectDB();
  const existing = await SaturdayTestMark.countDocuments();
  if (existing > 0) {
    console.log(`[SeedSaturday] Already has ${existing} Saturday test marks. Skipping.`);
    await mongoose.connection.close();
    return;
  }

  const admin = await Admin.findOne({});
  const students = await Student.find({ isActive: true }).sort({ admissionNumber: 1 });
  const saturdays = getRecentSaturdays(3);
  if (!admin || !students.length || !saturdays.length) {
    console.log('[SeedSaturday] Nothing to seed.');
    await mongoose.connection.close();
    return;
  }

  const baseScores = [44, 47, 29, 41, 38, 34, 46, 42, 31, 37];
  let created = 0;

  for (let si = 0; si < saturdays.length; si += 1) {
    const date = saturdays[si];
    await SaturdayTestPaper.findOneAndUpdate(
      { testDate: date },
      { $setOnInsert: { defaultTotalMarks: 50, papers: [], updatedBy: admin._id } },
      { upsert: true }
    );

    for (let i = 0; i < students.length; i += 1) {
      // Intentionally leave 2 students absent on 1 Saturday so missing ≠ zero is demonstrated clearly
      if (si === 1 && (i === 2 || i === 5)) continue;
      const s = students[i];
      const delta = (si - 1) * 2 + (i % 3 === 0 ? 1 : -1);
      const obtained = Math.max(15, Math.min(50, (baseScores[i % baseScores.length] || 36) + delta));
      await SaturdayTestMark.findOneAndUpdate(
        { student: s._id, testDate: date },
        {
          $set: {
            marksObtained: obtained,
            totalMarks: 50,
            percentage: calculatePercentage(obtained, 50),
            updatedBy: admin._id,
          },
        },
        { upsert: true }
      );
      created += 1;
    }
  }

  console.log(`[SeedSaturday] Seeded ${created} Saturday test marks across ${saturdays.join(', ')}`);
  await mongoose.connection.close();
}

seed().catch((err) => {
  console.error('[SeedSaturday] Failed:', err);
  process.exit(1);
});
