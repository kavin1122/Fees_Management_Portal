import express from 'express';
import { getReportData, exportReportFile } from '../controllers/reportController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, admin);

router.get('/', getReportData);
router.get('/export', exportReportFile);

export default router;
