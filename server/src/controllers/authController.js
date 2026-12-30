import bcrypt from 'bcryptjs';
import Admin from '../models/Admin.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { signAdminToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const admin = await Admin.findOne({ email }).select('+passwordHash');

  if (!admin) {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  admin.lastLoginAt = new Date();
  await admin.save();

  const token = signAdminToken(admin);
  setAuthCookie(res, token);

  req.admin = admin;
  await logAudit(req, {
    action: 'ADMIN_LOGIN',
    entityType: 'Admin',
    entityId: admin._id,
    summary: `Admin signed in: ${admin.email}${req.headers['x-client-type'] === 'mobile' ? ' (mobile)' : ''}`,
  });

  const payload = {
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      lastLoginAt: admin.lastLoginAt,
    },
  };
  // Only return raw JWT in response body for native mobile clients (stored in OS SecureStore)
  if (req.headers['x-client-type'] === 'mobile') {
    payload.token = token;
  }

  return res.json({
    success: true,
    data: payload,
  });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.admin) {
    // Increment tokenVersion to immediately revoke active JWTs
    await Admin.findByIdAndUpdate(req.admin._id, { $inc: { tokenVersion: 1 } });
    await logAudit(req, {
      action: 'ADMIN_LOGOUT',
      entityType: 'Admin',
      entityId: req.admin._id,
      summary: `Admin signed out: ${req.admin.email}`,
    });
  }
  clearAuthCookie(res);
  return res.json({ success: true, message: 'Signed out successfully.' });
});

export const getMe = asyncHandler(async (req, res) => {
  return res.json({
    success: true,
    data: {
      admin: {
        id: req.admin._id,
        name: req.admin.name,
        email: req.admin.email,
        role: req.admin.role,
        lastLoginAt: req.admin.lastLoginAt,
      },
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!admin) {
    return res.status(404).json({ success: false, message: 'Admin not found.' });
  }

  const isMatch = await bcrypt.compare(currentPassword, admin.passwordHash);
  if (!isMatch) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
  }

  admin.passwordHash = await bcrypt.hash(newPassword, 12);
  admin.tokenVersion = (admin.tokenVersion || 0) + 1;
  await admin.save();

  // Re-issue cookie with new tokenVersion so current session stays active smoothly
  const token = signAdminToken(admin);
  setAuthCookie(res, token);

  await logAudit(req, {
    action: 'PASSWORD_CHANGED',
    entityType: 'Admin',
    entityId: admin._id,
    summary: `Admin changed password: ${admin.email}`,
  });

  const response = { success: true, message: 'Password updated successfully.' };
  if (req.headers['x-client-type'] === 'mobile') {
    response.token = token;
  }
  return res.json(response);
});
