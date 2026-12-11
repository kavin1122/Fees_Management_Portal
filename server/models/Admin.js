import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    employeeId: { type: String, trim: true, sparse: true, unique: true },
    designation: { type: String, trim: true, default: 'Accounts Administrator' },
    department: { type: String, trim: true, default: 'Accounts & Finance' },
    mobileNumber: { type: String, trim: true, default: '' },
    permissions: {
      type: [String],
      default: [
        'MANAGE_STUDENTS',
        'MANAGE_FEES',
        'VERIFY_PAYMENTS',
        'MANAGE_SETTINGS',
        'VIEW_REPORTS',
      ],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Admin', adminSchema);
