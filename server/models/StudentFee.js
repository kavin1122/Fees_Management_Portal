import mongoose from 'mongoose';
import { FEE_CATEGORIES } from './FeeStructure.js';

const studentFeeSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    feeStructure: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeStructure', default: null },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: FEE_CATEGORIES,
      required: true,
      index: true,
    },
    academicYear: { type: String, required: true, trim: true, index: true },
    semester: { type: Number, required: true, min: 1, max: 8, index: true },
    totalAmount: { type: Number, required: true, min: 1 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'PARTIAL', 'PAID', 'OVERDUE'],
      default: 'PENDING',
      index: true,
    },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    remarks: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

studentFeeSchema.virtual('remainingAmount').get(function () {
  return Math.max(0, (this.totalAmount || 0) - (this.paidAmount || 0));
});

studentFeeSchema.index(
  { student: 1, academicYear: 1, semester: 1, category: 1, title: 1 },
  { unique: true }
);
studentFeeSchema.index({ student: 1, status: 1 });

export default mongoose.model('StudentFee', studentFeeSchema);
