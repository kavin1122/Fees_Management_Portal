import multer from 'multer';
import path from 'path';

export const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.xlsx', '.xls', '.csv'].includes(ext)) {
      const err = new Error('Only .xlsx, .xls, or .csv files are allowed.');
      err.statusCode = 400;
      return cb(err, false);
    }
    cb(null, true);
  },
});
