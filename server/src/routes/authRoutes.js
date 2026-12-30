import { Router } from 'express';
import { login, logout, getMe, changePassword } from '../controllers/authController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { loginSchema, changePasswordSchema } from '../validators/schemas.js';

const router = Router();

// Admin-only authentication — NO public registration route exists
router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/logout', requireAdmin, logout);
router.get('/me', requireAdmin, getMe);
router.post('/change-password', requireAdmin, validate(changePasswordSchema), changePassword);

export default router;
