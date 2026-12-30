import multer from 'multer';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB max
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, and WEBP image files are permitted.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

export const uploadStudentPhotoMiddleware = upload.single('photo');

// Allow up to 10 test paper photos per upload (JPG, PNG, WEBP, max 5 MB each)
const paperUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, and WEBP image files are permitted.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

export const uploadTestPapersMiddleware = paperUpload.array('papers', 10);
export const uploadSinglePaperMiddleware = paperUpload.single('paper');
