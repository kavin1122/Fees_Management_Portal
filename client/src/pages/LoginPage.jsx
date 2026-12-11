import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  User as UserIcon,
  Calendar,
  Hash,
  Phone,
  Building2,
  GraduationCap,
  KeyRound,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import axios from 'axios';

const DEPARTMENTS = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'CSBS', 'BIOTECH'];

export default function LoginPage() {
  const { login, registerStudent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('student'); // 'student' | 'admin'
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [forgotResult, setForgotResult] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    loginId: '',
    password: '',
    fullName: '',
    registerNumber: '',
    email: '',
    mobileNumber: '',
    department: 'CSE',
    academicYear: '2025-2026',
    currentSemester: '1',
    admissionYear: String(new Date().getFullYear()),
    dob: '',
    adminSecretKey: '',
    forgotIdentifier: '',
  });

  const handleChange = (e) => setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'forgot') {
        const res = await axios.post('/api/auth/forgot-password', {
          identifier: formData.forgotIdentifier,
        });
        setForgotResult(res.data);
        toast.success(res.data.message);
      } else if (mode === 'register' && role === 'student') {
        await registerStudent({
          fullName: formData.fullName,
          registerNumber: formData.registerNumber,
          email: formData.email,
          mobileNumber: formData.mobileNumber,
          department: formData.department,
          academicYear: formData.academicYear,
          currentSemester: Number(formData.currentSemester),
          admissionYear: Number(formData.admissionYear),
          dob: formData.dob,
          password: formData.password,
        });
        toast.success('Registration successful! Welcome to the Fee Management Portal.');
      } else if (mode === 'register' && role === 'admin') {
        await axios.post('/api/auth/register-admin', {
          name: formData.fullName,
          email: formData.email,
          password: formData.password,
          mobileNumber: formData.mobileNumber,
          adminSecretKey: formData.adminSecretKey,
        });
        toast.success('Admin account created. Please sign in.');
        setMode('login');
        setFormData((prev) => ({ ...prev, loginId: prev.email, password: '' }));
      } else {
        await login(formData.loginId, formData.password, role);
        toast.success('Signed in successfully!');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Authentication failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setError('');
    setForgotResult(null);
    setShowPassword(false);
    setMode(nextMode);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-[#0a0a0a] to-black">
      {/* Animated background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-purple-600/30 rounded-full blur-[120px] mix-blend-screen animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[30rem] h-[30rem] bg-blue-600/20 rounded-full blur-[120px] mix-blend-screen" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className={`glass-card w-full ${
          mode === 'register' && role === 'student' ? 'max-w-xl' : 'max-w-md'
        } p-7 sm:p-8 rounded-2xl relative z-10 my-6`}
      >
        <div className="text-center mb-6">
          <img
            src="/fee-portal-logo.png"
            alt="Fee Management Portal"
            className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-white p-1.5 object-contain shadow-lg"
          />
          <h2 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            {mode === 'forgot'
              ? 'Reset Password'
              : mode === 'register'
              ? role === 'student'
                ? 'Student Registration'
                : 'Admin Registration'
              : 'Fee Management Portal'}
          </h2>
          <p className="text-gray-400 text-sm mt-1">Manage and pay your fees online</p>
        </div>

        {/* Role Toggle */}
        {mode !== 'forgot' && (
          <div className="flex p-1 bg-gray-900/60 rounded-xl mb-6 relative border border-gray-800">
            <motion.div
              className="absolute shadow-lg inset-y-1 w-[calc(50%-4px)] bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg"
              animate={{ x: role === 'student' ? 4 : '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            />
            <button
              type="button"
              className={`flex-1 py-2 text-sm font-medium z-10 transition-colors ${
                role === 'student' ? 'text-white' : 'text-gray-400'
              }`}
              onClick={() => {
                setRole('student');
                setError('');
              }}
            >
              Student
            </button>
            <button
              type="button"
              className={`flex-1 py-2 text-sm font-medium z-10 transition-colors ${
                role === 'admin' ? 'text-white' : 'text-gray-400'
              }`}
              onClick={() => {
                setRole('admin');
                setError('');
              }}
            >
              Admin
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.form
            key={`${role}-${mode}`}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25 }}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            {error && (
              <div className="p-3 bg-red-500/15 border border-red-500/40 text-red-400 rounded-xl text-sm text-center">
                {error}
              </div>
            )}

            {mode === 'forgot' && (
              <div className="space-y-4">
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="forgotIdentifier"
                    type="text"
                    placeholder="Enter Email or Register Number"
                    value={formData.forgotIdentifier}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                {forgotResult && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-2">
                    <p>{forgotResult.message}</p>
                    {forgotResult.resetToken && (
                      <button
                        type="button"
                        onClick={() => navigate(`/reset-password/${forgotResult.resetToken}`)}
                        className="underline font-semibold text-purple-300 hover:text-purple-200"
                      >
                        Click here to reset your password now â†’
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && role === 'student' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    name="fullName"
                    placeholder="Full Name"
                    value={formData.fullName}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    name="registerNumber"
                    placeholder="Register Number (e.g. SAMPLE001)"
                    value={formData.registerNumber}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white uppercase focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    name="email"
                    type="email"
                    placeholder="College / Personal Email"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    name="mobileNumber"
                    placeholder="Mobile Number"
                    value={formData.mobileNumber}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className="w-full bg-gray-900 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <select
                    name="currentSemester"
                    value={formData.currentSemester}
                    onChange={handleChange}
                    className="w-full bg-gray-900 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    name="academicYear"
                    placeholder="Academic Year (2025-2026)"
                    value={formData.academicYear}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    type="number"
                    name="admissionYear"
                    placeholder="Admission Year (2023)"
                    value={formData.admissionYear}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    name="dob"
                    placeholder="DOB (DD/MM/YYYY)"
                    value={formData.dob}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    minLength={6}
                    placeholder="Password (min 6 chars)"
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-2.5 pl-9 pr-10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && role === 'admin' && (
              <>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="fullName"
                    type="text"
                    placeholder="Full Name"
                    value={formData.fullName}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="email"
                    type="email"
                    placeholder="Official Email Address"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="adminSecretKey"
                    type="password"
                    placeholder="Admin Registration Key"
                    value={formData.adminSecretKey}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    placeholder="Password (min 6 chars)"
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}

            {mode === 'login' && (
              <>
                <div className="relative">
                  {role === 'student' ? (
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  ) : (
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  )}
                  <input
                    required
                    name="loginId"
                    type={role === 'student' ? 'text' : 'email'}
                    placeholder={
                      role === 'student'
                        ? 'Register Number, Email, or Full Name'
                        : 'Admin Email Address'
                    }
                    value={formData.loginId}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    required
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={role === 'student' ? 'Password or DOB (DD/MM/YYYY)' : 'Password'}
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full bg-gray-900/50 border border-gray-700/60 rounded-xl py-3 pl-10 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-purple-400 hover:text-purple-300 transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
              </>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold shadow-lg shadow-purple-500/30 disabled:opacity-50"
              type="submit"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'forgot'
                ? 'Send Reset Link'
                : mode === 'register'
                ? role === 'student'
                  ? 'Create Student Account'
                  : 'Register Admin'
                : 'Sign In'}
            </motion.button>
          </motion.form>
        </AnimatePresence>

        <div className="mt-5 text-center text-sm text-gray-400">
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-purple-400 hover:text-purple-300"
            >
              <ArrowLeft size={15} /> Back to Sign In
            </button>
          ) : (
            <>
              {mode === 'register' ? 'Already have an account? ' : `New ${role === 'student' ? 'Student' : 'Admin'}? `}
              <button
                type="button"
                className="text-purple-400 hover:text-purple-300 font-medium transition-colors"
                onClick={() => switchMode(mode === 'register' ? 'login' : 'register')}
              >
                {mode === 'register' ? 'Sign In' : 'Register Here'}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
