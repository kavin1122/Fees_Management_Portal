import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  Users,
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  ArrowRight,
  CreditCard,
} from 'lucide-react';
import PortalLayout from '../components/PortalLayout';
import StatusBadge from '../components/StatusBadge';
import { BarComparisonChart, CollectionTrendChart } from '../components/Charts';
import { useToast } from '../context/ToastContext';

export default function AdminDashboard() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await axios.get('/api/admin/stats');
        setStats(res.data);
      } catch (err) {
        toastRef.current.error(err.response?.data?.message || 'Failed to load admin statistics');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <PortalLayout title="Admin Overview">
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </PortalLayout>
    );
  }

  const cards = [
    {
      label: 'Total Students',
      value: stats?.totalStudents || 0,
      icon: Users,
      accent: 'text-blue-400 border-blue-500/20',
      sub: 'Registered student accounts',
    },
    {
      label: 'Total Fees Assigned',
      value: `₹${Number(stats?.totalFeesAssigned || 0).toLocaleString('en-IN')}`,
      icon: IndianRupee,
      accent: 'text-purple-300 border-purple-500/20',
      sub: 'Across all academic years',
    },
    {
      label: 'Total Fees Collected',
      value: `₹${Number(stats?.totalFeesCollected || 0).toLocaleString('en-IN')}`,
      icon: CheckCircle2,
      accent: 'text-emerald-400 border-emerald-500/20',
      sub: 'Verified Razorpay payments',
    },
    {
      label: 'Total Pending Fees',
      value: `₹${Number(stats?.totalPendingFees || 0).toLocaleString('en-IN')}`,
      icon: Clock,
      accent: 'text-red-400 border-red-500/20',
      sub: 'Assigned − Verified Collected',
    },
    {
      label: 'Verified Payments',
      value: stats?.totalVerifiedPayments || 0,
      icon: CheckCircle2,
      accent: 'text-teal-300 border-teal-500/20',
      sub: `₹${Number(stats?.totalVerifiedAmount || 0).toLocaleString('en-IN')} settled`,
    },
    {
      label: 'Pending Razorpay Orders',
      value: stats?.pendingPaymentOrders || 0,
      icon: CreditCard,
      accent: 'text-amber-400 border-amber-500/30',
      sub: `₹${Number(stats?.pendingPaymentAmount || 0).toLocaleString('en-IN')} awaiting completion`,
    },
    {
      label: 'Failed Payment Attempts',
      value: stats?.failedPayments || 0,
      icon: XCircle,
      accent: 'text-rose-400 border-rose-500/20',
      sub: 'Failed Razorpay checkout attempts',
    },
    {
      label: 'Overdue Fee Items',
      value: stats?.overdueFeesCount || 0,
      icon: AlertTriangle,
      accent: 'text-orange-400 border-orange-500/20',
      sub: `₹${Number(stats?.overdueFeesAmount || 0).toLocaleString('en-IN')} past due date`,
    },
  ];

  return (
    <PortalLayout title="Admin Overview">
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Fee Accounts Control Center</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Payment metrics are computed from server-verified Razorpay transactions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/admin/verify-payments"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-sm font-semibold shadow-lg shadow-amber-500/20"
            >
              <CreditCard size={16} />
              <span>Payment History ({stats?.pendingPaymentOrders || 0} pending)</span>
            </Link>
          </div>
        </div>

        {/* 8 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((c, idx) => {
            const Icon = c.icon;
            return (
              <motion.div
                key={c.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className={`glass-card p-5 rounded-2xl relative overflow-hidden border ${c.accent}`}
              >
                <div className="absolute top-0 right-0 p-3 opacity-10">
                  <Icon size={58} />
                </div>
                <p className="text-xs uppercase tracking-wider text-gray-400 font-medium">
                  {c.label}
                </p>
                <p className={`text-2xl font-bold mt-2 ${c.accent.split(' ')[0]}`}>{c.value}</p>
                <p className="text-xs text-gray-500 mt-1">{c.sub}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BarComparisonChart
            title="Department-Wise Fee Collection"
            data={(stats?.departmentStats || []).map((d) => ({
              label: `${d.department} (${d.students})`,
              assigned: d.assigned,
              collected: d.collected,
            }))}
          />
          <CollectionTrendChart
            title="Monthly Verified Collections (Last 6 Months)"
            data={stats?.monthlyCollection || []}
          />
        </div>

        {/* Recent Razorpay Activity */}
        <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
          <div className="p-5 border-b border-gray-800 flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2">
              <CreditCard size={18} className="text-amber-400" />
              <span>Recent Razorpay Activity</span>
            </h3>
            <Link
              to="/admin/verify-payments"
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 flex items-center gap-1"
            >
              <span>Open Payment History</span>
              <ArrowRight size={14} />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                <tr>
                  <th className="p-4">Student</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Payment / Order ID</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Submitted</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60 text-sm">
                {(stats?.recentPaymentAttempts || []).map((sub) => (
                  <tr key={sub._id} className="hover:bg-white/5 transition-colors">
                    <td className="p-4">
                      <p className="font-semibold text-white">{sub.student?.fullName}</p>
                      <p className="text-xs font-mono text-purple-300">
                        {sub.student?.registerNumber}
                      </p>
                    </td>
                    <td className="p-4 text-gray-300">{sub.student?.department}</td>
                    <td className="p-4 font-mono text-purple-300">
                      {sub.razorpayPaymentId || sub.razorpayOrderId || '—'}
                    </td>
                    <td className="p-4 font-bold">
                      ₹{Number(sub.submittedAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4 text-xs text-gray-400">
                      {new Date(sub.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={sub.status} />
                    </td>
                  </tr>
                ))}
                {(!stats?.recentPaymentAttempts ||
                  stats.recentPaymentAttempts.length === 0) && (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-gray-500">
                      No Razorpay payment attempts have been recorded.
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
