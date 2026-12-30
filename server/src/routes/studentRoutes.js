import { Router } from 'express';
import {
  getStudentMeta,
  listStudents,
  getStudentById,
  createStudent,
  updateStudent,
  updateStudentStatus,
  deleteStudent,
  uploadPhoto,
  removePhoto,
  getPhoto,
  getStudentOverview,
} from '../controllers/studentController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadStudentPhotoMiddleware } from '../middleware/upload.js';
import { studentCreateSchema, studentUpdateSchema, studentStatusSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAdmin);

router.get('/meta', getStudentMeta);
router.get('/', listStudents);
router.post('/', validate(studentCreateSchema), createStudent);
router.get('/:id', getStudentById);
router.get('/:id/overview', getStudentOverview);
router.put('/:id', validate(studentUpdateSchema), updateStudent);
router.patch('/:id/status', validate(studentStatusSchema), updateStudentStatus);
router.delete('/:id', deleteStudent);

// Protected student photo upload & private delivery
router.post('/:id/photo', uploadStudentPhotoMiddleware, uploadPhoto);
router.delete('/:id/photo', removePhoto);
router.get('/:id/photo', getPhoto);

export default router;
