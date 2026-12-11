import express from 'express';
import {
  getFeeCategories,
  getAcademicYears,
  createAcademicYear,
  setCurrentAcademicYear,
  getFeeStructures,
  createFeeStructure,
  updateFeeStructure,
  deleteFeeStructure,
  assignFeeToStudent,
  assignFeeBulk,
  getMyFeeBreakdown,
  getStudentFeeBreakdown,
  updateStudentFee,
  deleteStudentFee,
} from '../controllers/feeController.js';
import { protect, admin, studentOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/categories', protect, getFeeCategories);
router.get('/academic-years', protect, getAcademicYears);
router.post('/academic-years', protect, admin, createAcademicYear);
router.put('/academic-years/:id/current', protect, admin, setCurrentAcademicYear);

router.get('/structures', protect, getFeeStructures);
router.post('/structures', protect, admin, createFeeStructure);
router.put('/structures/:id', protect, admin, updateFeeStructure);
router.delete('/structures/:id', protect, admin, deleteFeeStructure);

router.get('/my-breakdown', protect, studentOnly, getMyFeeBreakdown);
router.get('/student/:studentId', protect, admin, getStudentFeeBreakdown);
router.post('/assign-student', protect, admin, assignFeeToStudent);
router.post('/assign-bulk', protect, admin, assignFeeBulk);
router.put('/student-fee/:id', protect, admin, updateStudentFee);
router.delete('/student-fee/:id', protect, admin, deleteStudentFee);

export default router;
