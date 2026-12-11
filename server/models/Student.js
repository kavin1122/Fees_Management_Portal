import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    registerNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    mobileNumber: { type: String, trim: true, default: '' },
    dob: { type: String, trim: true, default: '' },
    department: { type: String, required: true, trim: true, uppercase: true, index: true },
    academicYear: { type: String, required: true, trim: true, default: '2025-2026', index: true },
    currentSemester: { type: Number, required: true, min: 1, max: 8, default: 1, index: true },
    admissionYear: { type: Number, required: true, default: 2023 },
    yearOfStudy: { type: String, trim: true, default: 'First' },
    totalAssignedFees: { type: Number, default: 0, min: 0 },
    totalPaidAmount: { type: Number, default: 0, min: 0 },
    pendingAmount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

studentSchema.index({ department: 1, academicYear: 1, currentSemester: 1 });
studentSchema.index({ fullName: 'text', registerNumber: 'text', email: 'text' });

export default mongoose.model('Student', studentSchema);
