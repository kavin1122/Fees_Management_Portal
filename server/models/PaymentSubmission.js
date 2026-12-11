import mongoose from 'mongoose';

const paymentSubmissionSchema = new mongoose.Schema(
  {
    submissionCode: { type: String, required: true, unique: true, trim: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentFee: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentFee', required: true, index: true },
    feeTitle: { type: String, required: true, trim: true },
    feeCategory: { type: String, required: true, trim: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    academicYear: { type: String, required: true, trim: true },
    submittedAmount: { type: Number, required: true, min: 1 },
    amountPaise: { type: Number, min: 1 },
    balanceBefore: { type: Number, min: 0 },
    balanceAfter: { type: Number, min: 0 },
    totalAmountAtOrder: { type: Number, min: 0 },
    gatewayProvider: {
      type: String,
      enum: ['manual_upi', 'razorpay'],
      default: 'manual_upi',
      index: true,
    },
    razorpayOrderId: { type: String, trim: true },
    razorpayPaymentId: { type: String, trim: true },
    signatureVerified: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
    upiReferenceNumber: {
      type: String,
      uppercase: true,
      trim: true,
      default: '',
      maxlength: 40,
    },
    upiApp: {
      type: String,
      enum: ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Other UPI'],
      default: 'Google Pay',
    },
    paymentDate: { type: Date, required: true },
    screenshotUrl: { type: String, default: '' },
    screenshotOriginalName: { type: String, default: '' },
    studentRemarks: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: [
        'CREATING',
        'PENDING_PAYMENT',
        'PROCESSING',
        'PENDING_VERIFICATION',
        'SUCCESS',
        'FAILED',
        'REJECTED',
        'REFUNDED',
      ],
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, default: '' },
    adminNotes: { type: String, trim: true, default: '' },
    resubmittedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentSubmission', default: null },
  },
  { timestamps: true }
);

// Keep legacy manual-payment references unique while preserving historical submissions.
paymentSubmissionSchema.index(
  { upiReferenceNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['PENDING_VERIFICATION', 'SUCCESS'] } },
  }
);
paymentSubmissionSchema.index({ student: 1, createdAt: -1 });
paymentSubmissionSchema.index({ status: 1, createdAt: -1 });
paymentSubmissionSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true });
paymentSubmissionSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });
paymentSubmissionSchema.index(
  { studentFee: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['CREATING', 'PENDING_PAYMENT', 'PROCESSING'] },
      gatewayProvider: 'razorpay',
    },
  }
);

export default mongoose.model('PaymentSubmission', paymentSubmissionSchema);
