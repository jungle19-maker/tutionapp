import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Admin from '../models/Admin.js';

async function seedAdmin() {
  await connectDB();

  const name = process.env.ADMIN_NAME || 'Rishi Admin';
  const email = (process.env.ADMIN_EMAIL || 'admin@rishiclasses.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!password || password.length < 8) {
    console.error('ERROR: ADMIN_PASSWORD must be set in server/.env (min 8 chars).');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await Admin.findOne({ email });

  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.tokenVersion = (existing.tokenVersion || 0) + 1;
    await existing.save();
    console.log(`[SeedAdmin] Updated existing admin: ${email}`);
  } else {
    await Admin.create({ name, email, passwordHash, role: 'admin' });
    console.log(`[SeedAdmin] Created admin account: ${email}`);
  }

  await mongoose.connection.close();
}

seedAdmin().catch((err) => {
  console.error('[SeedAdmin] Failed:', err);
  process.exit(1);
});
