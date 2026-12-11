import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Users,
  Search,
  UploadCloud,
  Plus,
  Edit3,
  Trash2,
  X,
  Mail,
  Phone,
  Calendar,
  BookOpen,
} from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import StatusBadge from '../../components/StatusBadge';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

const DEPARTMENTS = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'CSBS'];

export default function AdminStudentsPage() {
  const toast = useToast();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentFees, setStudentFees] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    registerNumber: '',
    email: '',
    mobileNumber: '',
    dob: '',
    department: 'CSE',
    academicYear: '2025-2026',
    currentSemester: '1',
    admissionYear: String(new Date().getFullYear()),
    password: '',
    initialFeeAmount: '',
  });

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/admin/students', {
        params: {
          search: search || undefined,
          department: deptFilter !== 'ALL' ? deptFilter : undefined,
          semester: semFilter !== 'ALL' ? semFilter : undefined,
          paymentStatus: statusFilter !== 'ALL' ? statusFilter : undefined,
        },
      });
      setStudents(res.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, semFilter, statusFilter]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const openProfile = async (student) => {
    setSelectedStudent(student);
    try {
      const res = await axios.get(`/api/fees/student/${student._id}`);
      setStudentFees(res.data.fees || []);
    } catch {
      setStudentFees([]);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      fullName: '',
      registerNumber: '',
      email: '',
      mobileNumber: '',
      dob: '',
      department: 'CSE',
      academicYear: '2025-2026',
      currentSemester: '1',
      admissionYear: String(new Date().getFullYear()),
      password: '',
      initialFeeAmount: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (s) => {
    setEditingId(s._id);
    setForm({
      fullName: s.fullName || s.name || '',
      registerNumber: s.registerNumber || s.rollNumber || '',
      email: s.email || '',
      mobileNumber: s.mobileNumber || s.phone || '',
      dob: s.dob || '',
      department: s.department || 'CSE',
      academicYear: s.academicYear || '2025-2026',
      currentSemester: String(s.currentSemester || 1),
      admissionYear: String(s.admissionYear || 2023),
      password: '',
      initialFeeAmount: '',
    });
    setFormOpen(true);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await axios.put(`/api/admin/students/${editingId}`, {
          fullName: form.fullName,
          email: form.email,
          mobileNumber: form.mobileNumber,
          dob: form.dob,
          department: form.department,
          academicYear: form.academicYear,
          currentSemester: Number(form.currentSemester),
          admissionYear: Number(form.admissionYear),
        });
        toast.success('Student record updated.');
      } else {
        await axios.post('/api/admin/students', {
          ...form,
          currentSemester: Number(form.currentSemester),
          admissionYear: Number(form.admissionYear),
          initialFeeAmount: form.initialFeeAmount ? Number(form.initialFeeAmount) : 0,
        });
        toast.success('Student added successfully.');
      }
      setFormOpen(false);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await axios.delete(`/api/admin/students/${deleteTarget._id}`);
      toast.success(res.data.message);
      setDeleteTarget(null);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete blocked by safeguard');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setUploading(true);
    try {
      const res = await axios.post('/api/admin/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error uploading Excel file');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <PortalLayout title="Student Management">
      <div className="space-y-6">
        {/* Actions & Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={openAddModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-semibold shadow-lg shadow-purple-500/20"
            >
              <Plus size={18} />
              <span>Add Student</span>
            </button>
            <input
              type="file"
              id="excel-upload"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileUpload}
              disabled={uploading}
            />
            <label
              htmlFor="excel-upload"
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 cursor-pointer text-sm font-semibold shadow-lg shadow-emerald-500/20 ${
                uploading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <UploadCloud size={18} />
              <span>{uploading ? 'Uploading...' : 'Import Excel / CSV'}</span>
            </label>
          </div>
          <p className="text-xs text-gray-400">Showing {students.length} student(s)</p>
        </div>

        {/* Search & Filter Bar */}
        <div className="glass-card rounded-2xl p-4 border border-gray-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search Name, Register No, Email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={semFilter}
            onChange={(e) => setSemFilter(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>Semester {s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PENDING">Has Pending Dues</option>
            <option value="PAID">Fully Paid</option>
          </select>
        </div>

        {/* Students Table */}
        <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-gray-400">Loading students...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="p-4">Reg No</th>
                    <th className="p-4">Name</th>
                    <th className="p-4">Dept / Sem</th>
                    <th className="p-4">Assigned</th>
                    <th className="p-4">Paid</th>
                    <th className="p-4">Pending</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 text-sm">
                  {students.map((s) => {
                    const status =
                      s.totalAssignedFees > 0 && s.pendingAmount <= 0 ? 'PAID' : 'PENDING';
                    return (
                      <tr key={s._id} className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-mono text-gray-300">{s.registerNumber}</td>
                        <td
                          onClick={() => openProfile(s)}
                          className="p-4 font-bold text-purple-400 cursor-pointer hover:underline"
                        >
                          {s.fullName}
                        </td>
                        <td className="p-4 text-xs text-gray-300">
                          {s.department} • Sem {s.currentSemester}
                        </td>
                        <td className="p-4">₹{Number(s.totalAssignedFees).toLocaleString('en-IN')}</td>
                        <td className="p-4 text-emerald-400">
                          ₹{Number(s.totalPaidAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 text-red-400 font-semibold">
                          ₹{Number(s.pendingAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4">
                          <StatusBadge status={status} />
                        </td>
                        <td className="p-4">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => openEditModal(s)}
                              className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
                              title="Edit student"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(s)}
                              className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                              title="Delete student"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan="8" className="p-10 text-center text-gray-500">
                        No students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl p-6 text-white space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <h3 className="text-lg font-bold">
                {editingId ? 'Edit Student Details' : 'Add New Student'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg bg-gray-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Register Number *</label>
                <input
                  required
                  disabled={Boolean(editingId)}
                  value={form.registerNumber}
                  onChange={(e) => setForm({ ...form, registerNumber: e.target.value.toUpperCase() })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white uppercase disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Mobile Number</label>
                <input
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Department *</label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Current Semester</label>
                <select
                  value={form.currentSemester}
                  onChange={(e) => setForm({ ...form, currentSemester: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Academic Year</label>
                <input
                  value={form.academicYear}
                  onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Admission Year</label>
                <input
                  type="number"
                  value={form.admissionYear}
                  onChange={(e) => setForm({ ...form, admissionYear: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">DOB (DD/MM/YYYY)</label>
                <input
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              {!editingId && (
                <>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Initial Password</label>
                    <input
                      type="password"
                      placeholder="Defaults to DOB or Reg No"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">
                      Optional Initial Tuition Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Leave empty to assign later from Fee Management"
                      value={form.initialFeeAmount}
                      onChange={(e) => setForm({ ...form, initialFeeAmount: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-white"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-gray-800">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-gray-800 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-sm font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Student'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Student Profile & Fee Breakdown Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden text-white max-h-[90vh] flex flex-col">
            <div className="bg-gray-800/50 border-b border-gray-800 p-5 flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Users className="text-purple-400" size={20} /> Student Profile
              </h3>
              <button
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 bg-gray-800 rounded-full text-gray-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5">
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-gradient-to-tr from-purple-600 to-blue-500 rounded-full flex items-center justify-center text-2xl font-bold mb-2">
                  {selectedStudent.fullName?.charAt(0)}
                </div>
                <h4 className="text-xl font-bold">{selectedStudent.fullName}</h4>
                <p className="text-sm font-mono text-purple-400">{selectedStudent.registerNumber}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="bg-gray-800/40 border border-gray-800 p-3 rounded-xl flex items-center gap-2.5">
                  <Mail size={16} className="text-gray-400 shrink-0" />
                  <span className="truncate">{selectedStudent.email}</span>
                </div>
                <div className="bg-gray-800/40 border border-gray-800 p-3 rounded-xl flex items-center gap-2.5">
                  <Phone size={16} className="text-gray-400 shrink-0" />
                  <span>{selectedStudent.mobileNumber || 'N/A'}</span>
                </div>
                <div className="bg-gray-800/40 border border-gray-800 p-3 rounded-xl flex items-center gap-2.5">
                  <Calendar size={16} className="text-gray-400 shrink-0" />
                  <span>DOB: {selectedStudent.dob || 'N/A'}</span>
                </div>
                <div className="bg-gray-800/40 border border-gray-800 p-3 rounded-xl flex items-center gap-2.5">
                  <BookOpen size={16} className="text-gray-400 shrink-0" />
                  <span>
                    {selectedStudent.department} • Sem {selectedStudent.currentSemester} (
                    {selectedStudent.academicYear})
                  </span>
                </div>
              </div>

              <div className="p-4 bg-gray-800/30 border border-gray-700/50 rounded-xl space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Total Assigned Fees:</span>
                  <span className="font-semibold">
                    ₹{Number(selectedStudent.totalAssignedFees).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Verified Paid:</span>
                  <span className="font-semibold text-emerald-400">
                    ₹{Number(selectedStudent.totalPaidAmount).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-gray-700">
                  <span className="text-gray-300 font-semibold">Pending Balance:</span>
                  <span className="font-bold text-red-400">
                    ₹{Number(selectedStudent.pendingAmount).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {studentFees.length > 0 && (
                <div>
                  <h5 className="text-xs font-semibold uppercase text-gray-400 mb-2">
                    Assigned Fee Items ({studentFees.length})
                  </h5>
                  <div className="space-y-2">
                    {studentFees.map((f) => (
                      <div
                        key={f._id}
                        className="p-3 rounded-xl bg-gray-950/60 border border-gray-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">{f.title}</p>
                          <p className="text-gray-400">
                            {f.category} • Sem {f.semester}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">
                            ₹{f.paidAmount} / ₹{f.totalAmount}
                          </p>
                          <StatusBadge status={f.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        loading={deleting}
        variant="danger"
        title="Delete Student Account"
        message={`Are you sure you want to delete ${deleteTarget?.fullName} (${deleteTarget?.registerNumber})? Note: Students with verified payment transactions or receipts are protected and cannot be hard-deleted.`}
        confirmText="Delete Student"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </PortalLayout>
  );
}
