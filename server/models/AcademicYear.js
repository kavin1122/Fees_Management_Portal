import mongoose from 'mongoose';

const academicYearSchema = new mongoose.Schema(
  {
    yearCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^\d{4}-\d{4}$/, 'Academic year must be in YYYY-YYYY format (e.g., 2025-2026)'],
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true },
    description: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('AcademicYear', academicYearSchema);
