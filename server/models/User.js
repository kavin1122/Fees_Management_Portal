import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['student', 'admin'], default: 'student', index: true },
    name: { type: String, required: true, trim: true },
    rollNumber: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
      required: function () {
        return this.role === 'student';
      },
    },
    dob: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 4 },
    department: { type: String, trim: true },
    year: { type: String, trim: true },
    academicYear: { type: String, trim: true, default: '2025-2026' },
    currentSemester: { type: Number, min: 1, max: 8, default: 1 },
    admissionYear: { type: Number, default: 2023 },
    phone: { type: String, trim: true },
    feeTotal: { type: Number, default: 0, min: 0 },
    feePaid: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
    lastLogin: { type: Date },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model('User', userSchema);
