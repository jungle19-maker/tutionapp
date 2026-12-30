import { Router } from 'express';
import {
  getAttendanceSheet,
  saveBulkAttendance,
  editAttendanceRecord,
  getMonthlyAttendance,
  getAbsentStudents,
  getStudentAttendanceHistory,
} from '../controllers/attendanceController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { attendanceBulkSchema, attendanceUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAdmin);

router.get('/sheet', getAttendanceSheet);
router.post('/bulk', validate(attendanceBulkSchema), saveBulkAttendance);
router.patch('/:id', validate(attendanceUpdateSchema), editAttendanceRecord);
router.get('/monthly', getMonthlyAttendance);
router.get('/absents', getAbsentStudents);
router.get('/history/:studentId', getStudentAttendanceHistory);

export default router;
