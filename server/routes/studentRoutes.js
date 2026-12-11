import express from 'express';
import {
  getStudentProfile,
  updateStudentProfile,
  getStudentDashboard,
} from '../controllers/studentController.js';
import { protect, studentOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, studentOnly);

router.route('/me').get(getStudentProfile).put(updateStudentProfile);
router.get('/dashboard', getStudentDashboard);

export default router;
