import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { Search, Eye, FileCheck2, ShieldCheck, X } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import StatusBadge from '../../components/StatusBadge';
import ReceiptModal from '../../components/ReceiptModal';
import { useToast } from '../../context/ToastContext';

const paymentStatuses = [
  { id: 'ALL', label: 'All Payments' },
  { id: 'PENDING_PAYMENT', label: 'Awaiting Payment' },
  { id: 'PROCESSING', label: 'Verification In Progress' },
  { id: 'SUCCESS', label: 'Successful' },
  { id: 'FAILED', label: 'Failed' },
];

export default function AdminVerifyPaymentsPage() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/payments', {
        params: {
          status: statusFilter,
          search: search || undefined,
          department: department !== 'ALL' ? department : undefined,
        },
      });
      setPayments(response.data || []);
    } catch (error) {
      toastRef.current.error(error.response?.data?.message || 'Failed to load Razorpay payment history');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, department]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  return (
    <PortalLayout title="Payment History">
      <div className="space-y-6">
        <div className="glass-card space-y-4 rounded-2xl border border-gray-800/80 p-5">
          <div className="flex flex-wrap gap-2">
            {paymentStatuses.map((status) => (
              <button
                key={status.id}
                type="button"
                onClick={() => setStatusFilter(status.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                  statusFilter === status.id
                    ? 'border-transparent bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                    : 'border-gray-800 bg-gray-900/70 text-gray-400 hover:text-white'
                }`}
              >
                {status.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="search"
                placeholder="Search student, register number, order or payment ID"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-xl border border-gray-700 bg-gray-900 py-2.5 pl-9 pr-3 text-sm text-white focus:border-purple-500 focus:outline-none"
              />
            </div>
            <select
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              className="rounded-xl border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-white focus:border-purple-500 focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'CSBS'].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="glass-card overflow-hidden rounded-2xl border border-gray-800/80">
          <div className="flex items-center justify-between border-b border-gray-800 p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <ShieldCheck size={18} className="text-purple-400" />
              Razorpay Payments ({payments.length})
            </h3>
            <button
              type="button"
              onClick={fetchPayments}
              className="text-xs font-semibold text-purple-300 hover:text-white"
            >
              Refresh
            </button>
          </div>
          {loading ? (
            <div className="p-10 text-center text-gray-400">Loading payment history...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-gray-800 bg-gray-900/60 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="p-4">Student</th>
                    <th className="p-4">Fee item</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payment / order ID</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 text-sm">
                  {payments.map((payment) => (
                    <tr key={payment._id} className="transition-colors hover:bg-white/5">
                      <td className="p-4">
                        <p className="font-semibold text-white">{payment.student?.fullName || '—'}</p>
                        <p className="font-mono text-xs text-purple-300">
                          {payment.student?.registerNumber || '—'} · {payment.student?.department || '—'}
                        </p>
                      </td>
                      <td className="p-4">
                        <p className="font-medium text-white">{payment.feeTitle}</p>
                        <p className="text-xs text-gray-400">
                          {payment.feeCategory} · Semester {payment.semester}
                        </p>
                      </td>
                      <td className="p-4 font-bold text-white">
                        ₹{Number(payment.submittedAmount).toLocaleString('en-IN')}
                      </td>
                      <td className="max-w-56 break-all p-4 font-mono text-xs text-purple-300">
                        {payment.razorpayPaymentId || payment.razorpayOrderId || '—'}
                      </td>
                      <td className="whitespace-nowrap p-4 text-xs text-gray-300">
                        {new Date(payment.paymentDate || payment.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="p-4"><StatusBadge status={payment.status} /></td>
                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPayment(payment)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gray-800 px-2.5 py-1.5 text-xs font-medium text-gray-200 hover:bg-gray-700"
                          >
                            <Eye size={14} /> Details
                          </button>
                          {payment.status === 'SUCCESS' && payment.receipt && (
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(payment.receipt)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-600/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
                            >
                              <FileCheck2 size={14} /> Receipt
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan="7" className="p-10 text-center text-gray-500">
                        No Razorpay payments match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <section className="w-full max-w-xl space-y-5 rounded-2xl border border-gray-800 bg-gray-900 p-6 text-white">
            <header className="flex items-center justify-between border-b border-gray-800 pb-3">
              <div>
                <h3 className="text-lg font-bold">Razorpay payment details</h3>
                <p className="font-mono text-xs text-gray-400">{selectedPayment.submissionCode}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="rounded-lg bg-gray-800 p-1.5 hover:bg-gray-700"
                aria-label="Close payment details"
              >
                <X size={18} />
              </button>
            </header>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-gray-400">Student</dt><dd>{selectedPayment.student?.fullName} ({selectedPayment.student?.registerNumber})</dd></div>
              <div><dt className="text-xs text-gray-400">Department / semester</dt><dd>{selectedPayment.student?.department} / {selectedPayment.semester}</dd></div>
              <div><dt className="text-xs text-gray-400">Fee item</dt><dd>{selectedPayment.feeTitle} · {selectedPayment.feeCategory}</dd></div>
              <div><dt className="text-xs text-gray-400">Amount</dt><dd>₹{Number(selectedPayment.submittedAmount).toLocaleString('en-IN')}</dd></div>
              <div><dt className="text-xs text-gray-400">Razorpay order ID</dt><dd className="break-all font-mono">{selectedPayment.razorpayOrderId || '—'}</dd></div>
              <div><dt className="text-xs text-gray-400">Razorpay payment ID</dt><dd className="break-all font-mono">{selectedPayment.razorpayPaymentId || '—'}</dd></div>
              <div><dt className="text-xs text-gray-400">Status</dt><dd className="mt-1"><StatusBadge status={selectedPayment.status} /></dd></div>
              <div><dt className="text-xs text-gray-400">Updated</dt><dd>{new Date(selectedPayment.updatedAt || selectedPayment.createdAt).toLocaleString('en-IN')}</dd></div>
            </dl>
          </section>
        </div>
      )}
      {activeReceipt && (
        <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </PortalLayout>
  );
}
