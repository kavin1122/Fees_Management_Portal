import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  GraduationCap,
  Calendar,
  CreditCard,
  ArrowRight,
  AlertCircle,
  FileText,
} from 'lucide-react';
import PortalLayout from '../components/PortalLayout';
import StatusBadge from '../components/StatusBadge';
import { DonutProgressChart, BarComparisonChart } from '../components/Charts';
import { useToast } from '../context/ToastContext';

export default function StudentDashboard() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const res = await axios.get('/api/students/dashboard');
        setData(res.data);
      } catch (err) {
        toastRef.current.error(err.response?.data?.message || 'Failed to load student dashboard');
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <PortalLayout title="Student Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PortalLayout>
    );
  }

  const { student, summary, categoryBreakdown = [], recentTransactions = [], recentPayments = [] } =
    data || {};

  return (
    <PortalLayout title="Student Dashboard">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-6 border border-gray-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <p className="text-xs uppercase tracking-wider text-purple-400 font-semibold">
              {student?.registerNumber} • {student?.department} • {summary?.academicYear}
            </p>
            <h2 className="text-2xl font-bold mt-1">Welcome, {student?.fullName}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-400">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap size={16} className="text-blue-400" />
                Semester {summary?.currentSemester}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={16} className="text-purple-400" />
                Next Due:{' '}
                {summary?.nextDueDate
                  ? new Date(summary.nextDueDate).toLocaleDateString('en-IN')
                  : 'No dues pending'}
              </span>
              <span>•</span>
              <StatusBadge status={summary?.paymentStatus} />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/student/fees"
              className="px-4 py-2.5 rounded-xl bg-gray-800/80 hover:bg-gray-700 border border-gray-700 text-sm font-medium transition-colors"
            >
              View Fee Breakdown
            </Link>
            {summary?.pendingAmount > 0 && (
              <Link
                to="/student/pay"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-sm font-semibold shadow-lg shadow-purple-500/20 transition-all"
              >
                <CreditCard size={17} />
                <span>Pay with Razorpay</span>
              </Link>
            )}
          </div>
        </motion.div>

        {/* Payment order status */}
        {summary?.pendingPaymentCount > 0 && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
            <AlertCircle size={20} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-amber-300">
                {summary.pendingPaymentCount} Razorpay payment order(s) in progress
              </p>
              <p className="text-amber-200/80 text-xs mt-0.5">
                ₹{Number(summary.pendingPaymentAmount).toLocaleString('en-IN')} will be applied to your
                fee balance only after successful gateway verification.
              </p>
            </div>
            <Link
              to="/student/history"
              className="text-xs font-semibold text-amber-300 hover:underline whitespace-nowrap"
            >
              Track Status →
            </Link>
          </div>
        )}

        {/* Primary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-5 rounded-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-3 opacity-10">
              <IndianRupee size={64} />
            </div>
            <h3 className="text-xs uppercase tracking-wider text-gray-400 font-medium">
              Total Fees
            </h3>
            <p className="text-2xl sm:text-3xl font-bold mt-2">
              ₹{Number(summary?.totalAssignedFees || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">Assigned across semesters</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="glass-card p-5 rounded-2xl relative overflow-hidden border border-emerald-500/20"
          >
            <div className="absolute top-0 right-0 p-3 text-emerald-500 opacity-10">
              <CheckCircle2 size={64} />
            </div>
            <h3 className="text-xs uppercase tracking-wider text-emerald-300 font-medium">
              Verified Paid Amount
            </h3>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-400 mt-2">
              ₹{Number(summary?.totalPaidAmount || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">Verified by Razorpay</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-5 rounded-2xl relative overflow-hidden bg-gradient-to-br from-red-500/10 to-transparent border border-red-500/20"
          >
            <div className="absolute top-0 right-0 p-3 text-red-500 opacity-10">
              <Clock size={64} />
            </div>
            <h3 className="text-xs uppercase tracking-wider text-red-300 font-medium">
              Pending Amount
            </h3>
            <p className="text-2xl sm:text-3xl font-bold text-red-400 mt-2">
              ₹{Number(summary?.pendingAmount || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">Total Assigned − Verified Paid</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="glass-card p-5 rounded-2xl flex items-center justify-between"
          >
            <div>
              <h3 className="text-xs uppercase tracking-wider text-gray-400 font-medium">
                Payment Progress
              </h3>
              <p className="text-2xl font-bold text-purple-300 mt-2">
                {summary?.paymentPercentage || 0}%
              </p>
              <p className="text-xs text-gray-500 mt-1">Sem {summary?.currentSemester}</p>
            </div>
            <DonutProgressChart percentage={summary?.paymentPercentage || 0} size={86} label="Paid" />
          </motion.div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <BarComparisonChart
              title="Fee Breakdown by Category"
              data={categoryBreakdown.map((c) => ({
                label: c.category,
                assigned: c.assigned,
                collected: c.paid,
              }))}
            />
          </div>

          <div className="glass-card rounded-2xl p-5 border border-gray-800/80 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-200 mb-3">Quick Payment Summary</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-gray-800/70">
                  <span className="text-gray-400">Register Number</span>
                  <span className="font-mono font-semibold">{student?.registerNumber}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-800/70">
                  <span className="text-gray-400">Current Semester</span>
                  <span className="font-semibold">Semester {summary?.currentSemester}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-800/70">
                  <span className="text-gray-400">Successful Transactions</span>
                  <span className="font-semibold text-emerald-400">{recentTransactions.length}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-400">Overall Status</span>
                  <StatusBadge status={summary?.paymentStatus} />
                </div>
              </div>
            </div>
            <Link
              to="/student/pay"
              className="mt-5 w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600/20 to-purple-600/20 hover:from-blue-600/30 hover:to-purple-600/30 border border-purple-500/30 text-purple-300 text-sm font-semibold flex items-center justify-center gap-2 transition-all"
            >
              <span>Proceed to Razorpay Checkout</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
          <div className="p-5 border-b border-gray-800 flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2">
              <FileText size={18} className="text-purple-400" />
              <span>Recent Razorpay Payments</span>
            </h3>
            <Link to="/student/history" className="text-xs text-purple-400 hover:text-purple-300 font-medium">
              View All History →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Fee Item</th>
                  <th className="p-4">Payment / Order ID</th>
                  <th className="p-4">Gateway</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60 text-sm">
                {recentPayments.map((payment) => (
                  <tr key={payment._id} className="hover:bg-white/5 transition-colors">
                    <td className="p-4 whitespace-nowrap">
                      {new Date(payment.paymentDate || payment.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-white">{payment.feeCategory}</p>
                      <p className="text-xs text-gray-400">Sem {payment.semester}</p>
                    </td>
                    <td className="p-4 font-mono text-purple-300">
                      {payment.razorpayPaymentId || payment.razorpayOrderId || '—'}
                    </td>
                    <td className="p-4 text-gray-300">Razorpay</td>
                    <td className="p-4 font-semibold">
                      ₹{Number(payment.submittedAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={payment.status} />
                    </td>
                  </tr>
                ))}
                {recentPayments.length === 0 && (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-gray-500">
                      No Razorpay payments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
