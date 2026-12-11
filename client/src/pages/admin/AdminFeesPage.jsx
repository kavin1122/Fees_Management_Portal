import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Layers, Plus, Trash2, Users, UserCheck, Calendar } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

const FEE_CATEGORIES = [
  'Tuition Fees',
  'Examination Fees',
  'Laboratory Fees',
  'Library Fees',
  'Hostel Fees',
  'Transport Fees',
  'Other Fees',
];
const DEPARTMENTS = ['ALL', 'CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'CSBS'];

export default function AdminFeesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('assign'); // 'assign' | 'structures' | 'years'
  const [structures, setStructures] = useState([]);
  const [students, setStudents] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newStruct, setNewStruct] = useState({
    title: '',
    category: 'Tuition Fees',
    academicYear: '2025-2026',
    department: 'ALL',
    semester: '1',
    amount: '',
    dueDate: '',
    description: '',
  });

  const [individualAssign, setIndividualAssign] = useState({
    studentId: '',
    mode: 'structure', // 'structure' | 'custom'
    feeStructureId: '',
    title: '',
    category: 'Tuition Fees',
    academicYear: '2025-2026',
    semester: '1',
    totalAmount: '',
    dueDate: '',
    remarks: '',
  });

  const [bulkAssign, setBulkAssign] = useState({
    feeStructureId: '',
    department: 'ALL',
    academicYear: '2025-2026',
    semester: '1',
  });

  const [newYear, setNewYear] = useState({
    yearCode: '',
    startDate: '',
    endDate: '',
    isCurrent: false,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fsRes, stuRes, yrRes] = await Promise.all([
        axios.get('/api/fees/structures'),
        axios.get('/api/admin/students'),
        axios.get('/api/fees/academic-years'),
      ]);
      setStructures(fsRes.data || []);
      setStudents(stuRes.data || []);
      setYears(yrRes.data || []);

      if (fsRes.data?.length > 0 && !bulkAssign.feeStructureId) {
        setBulkAssign((prev) => ({
          ...prev,
          feeStructureId: fsRes.data[0]._id,
          department: fsRes.data[0].department,
          academicYear: fsRes.data[0].academicYear,
          semester: String(fsRes.data[0].semester),
        }));
      }
      if (stuRes.data?.length > 0 && !individualAssign.studentId) {
        setIndividualAssign((prev) => ({
          ...prev,
          studentId: stuRes.data[0]._id,
          feeStructureId: fsRes.data?.[0]?._id || '',
        }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fee data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateStructure = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/fees/structures', {
        ...newStruct,
        semester: Number(newStruct.semester),
        amount: Number(newStruct.amount),
      });
      toast.success('Fee structure created.');
      setNewStruct({
        title: '',
        category: 'Tuition Fees',
        academicYear: '2025-2026',
        department: 'ALL',
        semester: '1',
        amount: '',
        dueDate: '',
        description: '',
      });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create fee structure');
    }
  };

  const handleIndividualAssign = async (e) => {
    e.preventDefault();
    try {
      const payload =
        individualAssign.mode === 'structure'
          ? {
              studentId: individualAssign.studentId,
              feeStructureId: individualAssign.feeStructureId,
              remarks: individualAssign.remarks,
            }
          : {
              studentId: individualAssign.studentId,
              title: individualAssign.title,
              category: individualAssign.category,
              academicYear: individualAssign.academicYear,
              semester: Number(individualAssign.semester),
              totalAmount: Number(individualAssign.totalAmount),
              dueDate: individualAssign.dueDate,
              remarks: individualAssign.remarks,
            };
      await axios.post('/api/fees/assign-student', payload);
      toast.success('Fee assigned to student successfully.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign fee');
    }
  };

  const handleBulkAssign = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('/api/fees/assign-bulk', {
        feeStructureId: bulkAssign.feeStructureId,
        department: bulkAssign.department,
        academicYear: bulkAssign.academicYear,
        semester: Number(bulkAssign.semester),
      });
      toast.success(res.data.message);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk assignment failed');
    }
  };

  const handleCreateYear = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/fees/academic-years', newYear);
      toast.success('Academic year added.');
      setNewYear({ yearCode: '', startDate: '', endDate: '', isCurrent: false });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add academic year');
    }
  };

  const setActiveYear = async (id) => {
    try {
      await axios.put(`/api/fees/academic-years/${id}/current`);
      toast.success('Current academic year updated.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update academic year');
    }
  };

  const confirmDeleteStructure = async () => {
    if (!deleteTarget) return;
    try {
      await axios.delete(`/api/fees/structures/${deleteTarget._id}`);
      toast.success('Fee structure deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete structure');
      setDeleteTarget(null);
    }
  };

  return (
    <PortalLayout title="Fee Structure & Assignment">
      <div className="space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'assign', label: 'Assign Fees to Students', icon: UserCheck },
            { id: 'structures', label: 'Fee Structures', icon: Layers },
            { id: 'years', label: 'Academic Years', icon: Calendar },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white border-transparent shadow-lg shadow-purple-500/20'
                    : 'bg-gray-900/70 text-gray-400 border-gray-800 hover:text-white'
                }`}
              >
                <Icon size={16} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="p-10 text-center text-gray-400">Loading fee management...</div>
        ) : tab === 'assign' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Individual Assignment */}
            <form
              onSubmit={handleIndividualAssign}
              className="glass-card rounded-2xl p-6 border border-gray-800/80 space-y-4"
            >
              <h3 className="text-lg font-bold flex items-center gap-2">
                <UserCheck size={18} className="text-purple-400" />
                <span>Individual Student Fee Assignment</span>
              </h3>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Select Student</label>
                <select
                  required
                  value={individualAssign.studentId}
                  onChange={(e) =>
                    setIndividualAssign({ ...individualAssign, studentId: e.target.value })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {students.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.registerNumber} — {s.fullName} ({s.department}, Sem {s.currentSemester})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setIndividualAssign({ ...individualAssign, mode: 'structure' })}
                  className={`flex-1 py-2 rounded-lg border ${
                    individualAssign.mode === 'structure'
                      ? 'bg-purple-600/20 border-purple-500 text-purple-300 font-semibold'
                      : 'border-gray-700 text-gray-400'
                  }`}
                >
                  From Fee Structure
                </button>
                <button
                  type="button"
                  onClick={() => setIndividualAssign({ ...individualAssign, mode: 'custom' })}
                  className={`flex-1 py-2 rounded-lg border ${
                    individualAssign.mode === 'custom'
                      ? 'bg-purple-600/20 border-purple-500 text-purple-300 font-semibold'
                      : 'border-gray-700 text-gray-400'
                  }`}
                >
                  Custom Fee Item
                </button>
              </div>

              {individualAssign.mode === 'structure' ? (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Fee Structure</label>
                  <select
                    required
                    value={individualAssign.feeStructureId}
                    onChange={(e) =>
                      setIndividualAssign({ ...individualAssign, feeStructureId: e.target.value })
                    }
                    className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    {structures.map((fs) => (
                      <option key={fs._id} value={fs._id}>
                        {fs.title} ({fs.category} • Sem {fs.semester} • ₹{fs.amount})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Fee Title</label>
                    <input
                      required
                      placeholder="e.g. Hostel Mess Fee"
                      value={individualAssign.title}
                      onChange={(e) =>
                        setIndividualAssign({ ...individualAssign, title: e.target.value })
                      }
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Category</label>
                    <select
                      value={individualAssign.category}
                      onChange={(e) =>
                        setIndividualAssign({ ...individualAssign, category: e.target.value })
                      }
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {FEE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Semester</label>
                    <select
                      value={individualAssign.semester}
                      onChange={(e) =>
                        setIndividualAssign({ ...individualAssign, semester: e.target.value })
                      }
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>Sem {s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Amount (₹)</label>
                    <input
                      required
                      type="number"
                      min="1"
                      value={individualAssign.totalAmount}
                      onChange={(e) =>
                        setIndividualAssign({ ...individualAssign, totalAmount: e.target.value })
                      }
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Due Date</label>
                    <input
                      required
                      type="date"
                      value={individualAssign.dueDate}
                      onChange={(e) =>
                        setIndividualAssign({ ...individualAssign, dueDate: e.target.value })
                      }
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 font-semibold text-sm"
              >
                Assign Fee (Duplicate-Protected)
              </button>
            </form>

            {/* Bulk Department/Semester Assignment */}
            <form
              onSubmit={handleBulkAssign}
              className="glass-card rounded-2xl p-6 border border-gray-800/80 space-y-4 h-fit"
            >
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Users size={18} className="text-blue-400" />
                <span>Bulk Assign by Department & Semester</span>
              </h3>
              <p className="text-xs text-gray-400">
                Assigns a fee structure to all matching students. Any student who already has this
                exact fee assigned is automatically skipped to prevent duplicates.
              </p>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Select Fee Structure</label>
                <select
                  required
                  value={bulkAssign.feeStructureId}
                  onChange={(e) => {
                    const fs = structures.find((x) => x._id === e.target.value);
                    setBulkAssign({
                      ...bulkAssign,
                      feeStructureId: e.target.value,
                      department: fs?.department || bulkAssign.department,
                      academicYear: fs?.academicYear || bulkAssign.academicYear,
                      semester: fs ? String(fs.semester) : bulkAssign.semester,
                    });
                  }}
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {structures.map((fs) => (
                    <option key={fs._id} value={fs._id}>
                      {fs.title} ({fs.category} • {fs.department} • Sem {fs.semester} • ₹{fs.amount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Target Dept</label>
                  <select
                    value={bulkAssign.department}
                    onChange={(e) => setBulkAssign({ ...bulkAssign, department: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Academic Year</label>
                  <input
                    value={bulkAssign.academicYear}
                    onChange={(e) => setBulkAssign({ ...bulkAssign, academicYear: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Semester</label>
                  <select
                    value={bulkAssign.semester}
                    onChange={(e) => setBulkAssign({ ...bulkAssign, semester: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 font-semibold text-sm"
              >
                Bulk Assign to Matching Students
              </button>
            </form>
          </div>
        ) : tab === 'structures' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateStructure}
              className="lg:col-span-5 glass-card rounded-2xl p-6 border border-gray-800/80 space-y-3.5 h-fit"
            >
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Plus size={18} className="text-purple-400" />
                <span>Create Fee Structure</span>
              </h3>
              <input
                required
                placeholder="Fee Title (e.g., Sem 6 Tuition Fee)"
                value={newStruct.title}
                onChange={(e) => setNewStruct({ ...newStruct, title: e.target.value })}
                className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newStruct.category}
                  onChange={(e) => setNewStruct({ ...newStruct, category: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {FEE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={newStruct.department}
                  onChange={(e) => setNewStruct({ ...newStruct, department: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Academic Year (2025-2026)"
                  value={newStruct.academicYear}
                  onChange={(e) => setNewStruct({ ...newStruct, academicYear: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                />
                <select
                  value={newStruct.semester}
                  onChange={(e) => setNewStruct({ ...newStruct, semester: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Amount (₹)"
                  value={newStruct.amount}
                  onChange={(e) => setNewStruct({ ...newStruct, amount: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                />
                <input
                  required
                  type="date"
                  value={newStruct.dueDate}
                  onChange={(e) => setNewStruct({ ...newStruct, dueDate: e.target.value })}
                  className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 font-semibold text-sm"
              >
                Save Fee Structure
              </button>
            </form>

            <div className="lg:col-span-7 glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
              <div className="p-5 border-b border-gray-800 font-bold">
                Configured Fee Structures ({structures.length})
              </div>
              <div className="divide-y divide-gray-800/60">
                {structures.map((fs) => (
                  <div key={fs._id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white">{fs.title}</p>
                      <p className="text-xs text-gray-400">
                        {fs.category} • {fs.department} • Sem {fs.semester} • {fs.academicYear} • Due{' '}
                        {new Date(fs.dueDate).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-purple-300">
                        ₹{Number(fs.amount).toLocaleString('en-IN')}
                      </span>
                      <button
                        onClick={() => setDeleteTarget(fs)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
                {structures.length === 0 && (
                  <p className="p-8 text-center text-sm text-gray-500">No fee structures created.</p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateYear}
              className="glass-card rounded-2xl p-6 border border-gray-800/80 space-y-4 h-fit"
            >
              <h3 className="text-lg font-bold">Add Academic Year</h3>
              <input
                required
                placeholder="Year Code (e.g. 2026-2027)"
                value={newYear.yearCode}
                onChange={(e) => setNewYear({ ...newYear, yearCode: e.target.value })}
                className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Start Date</label>
                  <input
                    required
                    type="date"
                    value={newYear.startDate}
                    onChange={(e) => setNewYear({ ...newYear, startDate: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">End Date</label>
                  <input
                    required
                    type="date"
                    value={newYear.endDate}
                    onChange={(e) => setNewYear({ ...newYear, endDate: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={newYear.isCurrent}
                  onChange={(e) => setNewYear({ ...newYear, isCurrent: e.target.checked })}
                />
                <span>Set as current active academic year</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 font-semibold text-sm"
              >
                Create Academic Year
              </button>
            </form>

            <div className="glass-card rounded-2xl border border-gray-800/80 divide-y divide-gray-800/60">
              {years.map((y) => (
                <div key={y._id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-white">{y.yearCode}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(y.startDate).toLocaleDateString('en-IN')} –{' '}
                      {new Date(y.endDate).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  {y.isCurrent ? (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                      Current Year
                    </span>
                  ) : (
                    <button
                      onClick={() => setActiveYear(y._id)}
                      className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-medium"
                    >
                      Set Current
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Delete Fee Structure"
        message={`Delete "${deleteTarget?.title}"? Structures already assigned to students cannot be deleted.`}
        confirmText="Delete"
        onConfirm={confirmDeleteStructure}
        onCancel={() => setDeleteTarget(null)}
      />
    </PortalLayout>
  );
}
