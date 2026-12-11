import express from 'express';
import {
  createPaymentOrder,
  verifyPayment,
  getMyPaymentHistory,
  getPaymentAttemptDetails,
  getAllPaymentAttempts,
  getReceiptById,
  downloadReceiptPDF,
} from '../controllers/razorpayController.js';
import { protect, admin, studentOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

// Razorpay Checkout
router.post('/orders', protect, studentOnly, createPaymentOrder);
router.post('/verify', protect, studentOnly, verifyPayment);
router.get('/mine', protect, studentOnly, getMyPaymentHistory);

// Payment status and history
router.get('/receipt/:id', protect, getReceiptById);
router.get('/receipt/:id/pdf', protect, downloadReceiptPDF);
router.get('/', protect, admin, getAllPaymentAttempts);

// Student (own only) or Admin: payment detail
router.get('/:id', protect, getPaymentAttemptDetails);

export default router;
