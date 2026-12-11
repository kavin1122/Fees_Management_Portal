import mongoose from 'mongoose';

export const FEE_CATEGORIES = [
  'Tuition Fees',
  'Examination Fees',
  'Laboratory Fees',
  'Library Fees',
  'Hostel Fees',
  'Transport Fees',
  'Other Fees',
];

const feeStructureSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: FEE_CATEGORIES,
      required: true,
      index: true,
    },
    academicYear: { type: String, required: true, trim: true, index: true },
    department: { type: String, required: true, trim: true, uppercase: true, default: 'ALL', index: true },
    semester: { type: Number, required: true, min: 1, max: 8, index: true },
    amount: { type: Number, required: true, min: 1 },
    dueDate: { type: Date, required: true, index: true },
    description: { type: String, trim: true, default: '' },
    isMandatory: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

feeStructureSchema.index(
  { academicYear: 1, department: 1, semester: 1, category: 1, title: 1 },
  { unique: true }
);

export default mongoose.model('FeeStructure', feeStructureSchema);
