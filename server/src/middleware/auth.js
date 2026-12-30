import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { env } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'rishi_admin_token';

export function signAdminToken(admin) {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: admin.role,
      tv: admin.tokenVersion || 0,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
    maxAge: 12 * 60 * 60 * 1000, // 12h
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

export async function requireAdmin(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7).trim();
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    if (decoded.role !== 'admin' || !decoded.sub) {
      return res.status(403).json({ success: false, message: 'Forbidden: admin access only' });
    }

    const admin = await Admin.findById(decoded.sub).select('name email role tokenVersion lastLoginAt');
    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid session' });
    }

    if ((admin.tokenVersion || 0) !== (decoded.tv || 0)) {
      clearAuthCookie(res);
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }

    req.admin = admin;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      clearAuthCookie(res);
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    return next(err);
  }
}
