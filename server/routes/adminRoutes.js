import express from 'express';
import {
  getDashboardStats,
  getAllStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  uploadStudents,
  getAuditLogs,
} from '../controllers/adminController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { uploadExcel } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(protect, admin);

router.get('/stats', getDashboardStats);
router.get('/students', getAllStudents);
router.post('/students', createStudent);
router.put('/students/:id', updateStudent);
router.delete('/students/:id', deleteStudent);
router.post('/upload', uploadExcel.single('file'), uploadStudents);
router.get('/audit-logs', getAuditLogs);

export default router;
