import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAdmin);
router.get('/summary', getDashboardSummary);

export default router;
