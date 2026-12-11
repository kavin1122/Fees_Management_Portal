import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Layers, CreditCard, Calendar, CheckCircle2 } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function StudentFeesPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterSem, setFilterSem] = useState('ALL');
  const [filterCat, setFilterCat] = useState('ALL');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get('/api/fees/my-breakdown');
        setStudent(res.data.student);
        setFees(res.data.fees || []);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load fee breakdown');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = fees.filter((f) => {
    if (filterSem !== 'ALL' && String(f.semester) !== filterSem) return false;
    if (filterCat !== 'ALL' && f.category !== filterCat) return false;
    return true;
  });

  const semesters = [...new Set(fees.map((f) => String(f.semester)))].sort();
  const categories = [...new Set(fees.map((f) => f.category))];

  return (
    <PortalLayout title="My Fee Breakdown">
      <div className="space-y-6">
        {/* Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="glass-card p-5 rounded-2xl">
            <p className="text-xs uppercase text-gray-400">Total Assigned Fees</p>
            <p className="text-2xl font-bold mt-1">
              ₹{Number(student?.totalAssignedFees || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="glass-card p-5 rounded-2xl border border-emerald-500/20">
            <p className="text-xs uppercase text-emerald-300">Verified Paid</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              ₹{Number(student?.totalPaidAmount || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="glass-card p-5 rounded-2xl border border-red-500/20">
            <p className="text-xs uppercase text-red-300">Pending Balance</p>
            <p className="text-2xl font-bold text-red-400 mt-1">
              ₹{Number(student?.pendingAmount || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Filters + Table */}
        <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
          <div className="p-5 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Layers size={18} className="text-purple-400" />
              <span>Semester & Category Fee Breakdown</span>
            </h3>
            <div className="flex flex-wrap gap-3">
              <select
                value={filterSem}
                onChange={(e) => setFilterSem(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value="ALL">All Semesters</option>
                {semesters.map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-gray-400">Loading fee structure...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="p-4">Fee Title & Category</th>
                    <th className="p-4">Sem / Year</th>
                    <th className="p-4">Total</th>
                    <th className="p-4">Verified Paid</th>
                    <th className="p-4">Remaining</th>
                    <th className="p-4">Due Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 text-sm">
                  {filtered.map((fee) => {
                    const remaining = Math.max(0, fee.totalAmount - fee.paidAmount);
                    return (
                      <tr key={fee._id} className="hover:bg-white/5 transition-colors">
                        <td className="p-4">
                          <p className="font-semibold text-white">{fee.title}</p>
                          <p className="text-xs text-purple-300">{fee.category}</p>
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <p>Sem {fee.semester}</p>
                          <p className="text-xs text-gray-400">{fee.academicYear}</p>
                        </td>
                        <td className="p-4 font-medium">
                          ₹{Number(fee.totalAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 text-emerald-400 font-medium">
                          ₹{Number(fee.paidAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 font-bold text-red-400">
                          ₹{remaining.toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 whitespace-nowrap text-xs text-gray-300">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={13} className="text-gray-500" />
                            {new Date(fee.dueDate).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td className="p-4">
                          <StatusBadge status={fee.status} />
                        </td>
                        <td className="p-4 text-right">
                          {remaining > 0 ? (
                            <button
                              onClick={() => navigate(`/student/pay?feeId=${fee._id}`)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-xs font-semibold transition-all"
                            >
                              <CreditCard size={14} />
                              <span>Pay Now</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                              <CheckCircle2 size={14} /> Cleared
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan="8" className="p-10 text-center text-gray-500">
                        No fee records found matching your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
