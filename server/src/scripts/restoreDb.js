import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

async function restore() {
  const inputFile = process.argv[2];
  if (!inputFile) {
    console.error('Usage: npm run restore -- <path-to-backup.json>');
    process.exit(1);
  }

  const absPath = path.resolve(process.cwd(), inputFile);
  const raw = await fs.readFile(absPath, 'utf8');
  const snapshot = JSON.parse(raw);
  if (!snapshot?.collections || typeof snapshot.collections !== 'object') {
    console.error('Invalid backup file format.');
    process.exit(1);
  }

  await connectDB();
  const db = mongoose.connection.db;

  for (const [name, docs] of Object.entries(snapshot.collections)) {
    if (!Array.isArray(docs)) continue;
    const col = db.collection(name);
    await col.deleteMany({});
    if (docs.length > 0) {
      const normalized = docs.map((doc) => {
        const clone = { ...doc };
        if (typeof clone._id === 'string' && /^[0-9a-fA-F]{24}$/.test(clone._id)) {
          clone._id = new mongoose.Types.ObjectId(clone._id);
        }
        return clone;
      });
      await col.insertMany(normalized, { ordered: false });
    }
    console.log(`[Restore] ${name}: ${docs.length} documents`);
  }

  console.log('[Restore] Complete.');
  await mongoose.connection.close();
}

restore().catch((err) => {
  console.error('[Restore] Failed:', err);
  process.exit(1);
});
