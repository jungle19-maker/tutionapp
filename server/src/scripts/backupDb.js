import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';

const COLLECTIONS = [
  'admins',
  'students',
  'attendances',
  'weeklytests',
  'testresults',
  'feeperiods',
  'feepayments',
  'homeworks',
  'homeworkstatuses',
  'teacherremarks',
  'auditevents',
  'counters',
];

async function backup() {
  await connectDB();
  await fs.mkdir(env.backupsDir, { recursive: true });
  const db = mongoose.connection.db;
  const collections = {};
  let total = 0;

  for (const name of COLLECTIONS) {
    try {
      const docs = await db.collection(name).find({}).toArray();
      collections[name] = docs;
      total += docs.length;
    } catch {
      collections[name] = [];
    }
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filePath = path.join(env.backupsDir, `rishi-classes-backup-${stamp}.json`);
  await fs.writeFile(
    filePath,
    JSON.stringify({ createdAt: new Date().toISOString(), database: mongoose.connection.name, collections }, null, 2),
    'utf8'
  );

  console.log(`[Backup] Saved ${total} documents to ${filePath}`);
  await mongoose.connection.close();
}

backup().catch((err) => {
  console.error('[Backup] Failed:', err);
  process.exit(1);
});
