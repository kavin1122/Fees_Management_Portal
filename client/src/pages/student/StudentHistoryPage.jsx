import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  Search,
  Eye,
  FileCheck2,
  X,
  History,
} from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import StatusBadge from '../../components/StatusBadge';
import ReceiptModal from '../../components/ReceiptModal';
import { useToast } from '../../context/ToastContext';

export default function StudentHistoryPage() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/payments/mine', {
        params: {
          status: statusFilter,
          search: search || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setItems(res.data || []);
    } catch (err) {
      toastRef.current.error(err.response?.data?.message || 'Failed to load payment history');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, startDate, endDate]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <PortalLayout title="Payment History & Receipts">
      <div className="space-y-6">
        {/* Filters */}
        <div className="glass-card rounded-2xl p-5 border border-gray-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search payment ID, order ID, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_PAYMENT">Awaiting Payment</option>
            <option value="PROCESSING">Verifying Payment</option>
            <option value="SUCCESS">Successful</option>
            <option value="FAILED">Failed</option>
            <option value="PENDING_VERIFICATION">Legacy: Pending Verification</option>
            <option value="REJECTED">Legacy: Rejected</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          />
        </div>

        {/* Table */}
        <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
          <div className="p-5 border-b border-gray-800 flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2">
              <History size={18} className="text-purple-400" />
              <span>Payment Records ({items.length})</span>
            </h3>
          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-400">Loading history...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="p-4">Transaction ID</th>
                    <th className="p-4">Gateway</th>
                    <th className="p-4">Payment Reference</th>
                    <th className="p-4">Fee Category / Sem</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payment Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Receipt No</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 text-sm">
                  {items.map((item) => (
                    <tr key={item._id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4 font-mono text-xs text-gray-300">
                        {item.transaction?.transactionId || item.submissionCode}
                      </td>
                      <td className="p-4 text-xs text-gray-300">
                        {item.gatewayProvider === 'razorpay' ? 'Razorpay' : 'Legacy UPI'}
                      </td>
                      <td className="p-4 font-mono text-purple-300 font-medium">
                        {item.gatewayProvider === 'razorpay'
                          ? item.razorpayPaymentId || item.razorpayOrderId || '—'
                          : item.upiReferenceNumber || '—'}
                      </td>
                      <td className="p-4">
                        <p className="font-medium text-white">{item.feeCategory}</p>
                        <p className="text-xs text-gray-400">
                          Sem {item.semester} • {item.feeTitle}
                        </p>
                      </td>
                      <td className="p-4 font-semibold">
                        ₹{Number(item.submittedAmount).toLocaleString('en-IN')}
                      </td>
                      <td className="p-4 text-xs text-gray-300 whitespace-nowrap">
                        {new Date(item.paymentDate || item.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="p-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="p-4 font-mono text-xs text-emerald-300">
                        {item.receipt?.receiptNumber || '—'}
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setSelectedItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-medium"
                          >
                            <Eye size={13} /> Details
                          </button>
                          {item.status === 'SUCCESS' && item.receipt && (
                            <button
                              onClick={() => setActiveReceipt(item.receipt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold"
                            >
                              <FileCheck2 size={13} /> Receipt
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan="9" className="p-10 text-center text-gray-500">
                        No payment records match your search criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-gray-900 border border-gray-800 rounded-2xl p-6 text-white space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <h3 className="text-lg font-bold">
                {selectedItem.gatewayProvider === 'razorpay' ? 'Razorpay Payment Details' : 'Historical Payment Details'}
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Status</span>
                <StatusBadge status={selectedItem.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Order ID</span>
                <span className="font-mono">
                  {selectedItem.razorpayOrderId || selectedItem.submissionCode || '—'}
                </span>
              </div>
              {selectedItem.transaction && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Transaction ID</span>
                  <span className="font-mono text-emerald-300">
                    {selectedItem.transaction.transactionId}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-gray-400">
                  {selectedItem.gatewayProvider === 'razorpay' ? 'Razorpay Payment ID' : 'Legacy Payment Reference'}
                </span>
                <span className="break-all font-mono text-right text-purple-300">
                  {selectedItem.razorpayPaymentId ||
                    (selectedItem.gatewayProvider === 'razorpay'
                      ? 'Not completed'
                      : selectedItem.upiReferenceNumber || '—')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Amount</span>
                <span className="font-bold">
                  ₹{Number(selectedItem.submittedAmount).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Fee Item</span>
                <span>
                  {selectedItem.feeTitle} (Sem {selectedItem.semester})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Payment Date</span>
                <span>{new Date(selectedItem.paymentDate).toLocaleDateString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Verified Receipt Modal */}
      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </PortalLayout>
  );
}
