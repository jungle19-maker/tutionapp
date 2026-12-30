import { Router } from 'express';
import {
  getFeesDashboard,
  getStudentFeeLedger,
  updateFeePeriod,
  recordPayment,
  reversePayment,
  listPayments,
  getPaymentReceipt,
} from '../controllers/feeController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  feePeriodUpdateSchema,
  feePaymentCreateSchema,
  feePaymentReverseSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAdmin);

router.get('/dashboard', getFeesDashboard);
router.get('/student/:studentId', getStudentFeeLedger);
router.put('/period', validate(feePeriodUpdateSchema), updateFeePeriod);
router.get('/payments', listPayments);
router.post('/payments', validate(feePaymentCreateSchema), recordPayment);
// Note: No PUT/PATCH/DELETE on /payments/:id — transactions are immutable
router.post('/payments/:id/reverse', validate(feePaymentReverseSchema), reversePayment);
router.get('/payments/:id/receipt', getPaymentReceipt);

export default router;
