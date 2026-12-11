import mongoose from 'mongoose';

const receiptSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
      unique: true,
    },
    paymentSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentSubmission',
      required: true,
      unique: true,
    },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    registerNumber: { type: String, required: true, trim: true, uppercase: true },
    department: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true, trim: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    feeCategory: { type: String, required: true, trim: true },
    feeTitle: { type: String, required: true, trim: true },
    paymentAmount: { type: Number, required: true, min: 1 },
    upiReferenceNumber: { type: String, required: true, trim: true, uppercase: true },
    gatewayProvider: { type: String, enum: ['razorpay', 'manual_upi'], default: 'manual_upi' },
    razorpayOrderId: { type: String, trim: true, default: '' },
    razorpayPaymentId: { type: String, trim: true, default: '' },
    transactionDate: { type: Date, required: true },
    verificationDate: { type: Date, required: true },
    verifiedByName: { type: String, required: true, trim: true },
    paymentStatus: {
      type: String,
      enum: ['SUCCESS', 'REFUNDED'],
      default: 'SUCCESS',
    },
    remainingBalance: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

receiptSchema.index({ student: 1, createdAt: -1 });

export default mongoose.model('Receipt', receiptSchema);
