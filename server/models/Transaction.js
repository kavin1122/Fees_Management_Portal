import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true, trim: true },
    paymentSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentSubmission',
      required: true,
      unique: true,
    },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentFee: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentFee', required: true, index: true },
    feeTitle: { type: String, required: true, trim: true },
    feeCategory: { type: String, required: true, trim: true, index: true },
    semester: { type: Number, required: true, min: 1, max: 8, index: true },
    academicYear: { type: String, required: true, trim: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    paymentMode: { type: String, default: 'Razorpay Checkout' },
    gatewayProvider: { type: String, enum: ['razorpay', 'manual_upi'], default: 'manual_upi' },
    razorpayOrderId: { type: String, trim: true, default: '' },
    razorpayPaymentId: { type: String, trim: true, default: '' },
    upiApp: { type: String, default: 'Google Pay' },
    upiReferenceNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    paymentDate: { type: Date, required: true, index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: ['SUCCESS', 'REFUNDED'],
      default: 'SUCCESS',
      index: true,
    },
    refundReason: { type: String, trim: true, default: '' },
    refundedAt: { type: Date, default: null },
    refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    balanceBefore: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },
  },
  { timestamps: true }
);

transactionSchema.index({ student: 1, createdAt: -1 });
transactionSchema.index({ verifiedAt: -1, status: 1 });

export default mongoose.model('Transaction', transactionSchema);
