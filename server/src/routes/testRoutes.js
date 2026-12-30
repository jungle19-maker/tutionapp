import { Router } from 'express';
import {
  listTestDates,
  getTestSheet,
  saveIndividualMark,
  deleteIndividualRecord,
  uploadStudentPapers,
  replaceStudentPaper,
  deleteStudentPaper,
  getStudentPaperPhoto,
  getMonthlyReport,
  getStudentSaturdayTests,
} from '../controllers/saturdayTestController.js';
import { requireAdmin } from '../middleware/auth.js';
import { uploadTestPapersMiddleware, uploadSinglePaperMiddleware } from '../middleware/upload.js';

const router = Router();

router.use(requireAdmin);

// Saturday dates & overview sheet
router.get('/dates', listTestDates);
router.get('/sheet', getTestSheet);

// Strictly isolated per-student Saturday test record & paper photos
router.put('/student/:studentId/date/:date', saveIndividualMark);
router.delete('/student/:studentId/date/:date', deleteIndividualRecord);
router.post('/student/:studentId/date/:date/papers', uploadTestPapersMiddleware, uploadStudentPapers);
router.put('/student/:studentId/date/:date/papers/:photoId', uploadSinglePaperMiddleware, replaceStudentPaper);
router.delete('/student/:studentId/date/:date/papers/:photoId', deleteStudentPaper);
router.get('/student/:studentId/date/:date/papers/:photoId', getStudentPaperPhoto);

// Monthly student reports & individual history
router.get('/monthly-report', getMonthlyReport);
router.get('/student/:studentId', getStudentSaturdayTests);

export default router;
