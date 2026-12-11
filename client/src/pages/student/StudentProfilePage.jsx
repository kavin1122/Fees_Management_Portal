import { useState, useEffect } from 'react';
import axios from 'axios';
import { User as UserIcon, Lock, Save } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function StudentProfilePage() {
  const { updateStoredUser } = useAuth();
  const toast = useToast();

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [contact, setContact] = useState({ email: '', mobileNumber: '', dob: '' });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get('/api/students/me');
        setStudent(res.data);
        setContact({
          email: res.data.email || '',
          mobileNumber: res.data.mobileNumber || '',
          dob: res.data.dob || '',
        });
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await axios.put('/api/students/me', contact);
      setStudent(res.data.student);
      updateStoredUser({ email: res.data.student.email });
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast.error('New password and confirmation do not match.');
    }
    setSavingPassword(true);
    try {
      const res = await axios.put('/api/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      toast.success(res.data.message);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <PortalLayout title="My Profile & Security">
      {loading ? (
        <div className="p-10 text-center text-gray-400">Loading profile...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Academic & Contact Info */}
          <form
            onSubmit={handleSaveProfile}
            className="glass-card rounded-2xl p-6 border border-gray-800/80 space-y-5"
          >
            <h3 className="text-lg font-bold flex items-center gap-2">
              <UserIcon size={18} className="text-purple-400" />
              <span>Student Information</span>
            </h3>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-gray-900/70 border border-gray-800">
                <p className="text-xs text-gray-400">Full Name</p>
                <p className="font-semibold">{student?.fullName}</p>
              </div>
              <div className="p-3 rounded-xl bg-gray-900/70 border border-gray-800">
                <p className="text-xs text-gray-400">Register Number</p>
                <p className="font-mono font-semibold text-purple-300">{student?.registerNumber}</p>
              </div>
              <div className="p-3 rounded-xl bg-gray-900/70 border border-gray-800">
                <p className="text-xs text-gray-400">Department</p>
                <p className="font-semibold">{student?.department}</p>
              </div>
              <div className="p-3 rounded-xl bg-gray-900/70 border border-gray-800">
                <p className="text-xs text-gray-400">Academic Year / Sem</p>
                <p className="font-semibold">
                  {student?.academicYear} (Sem {student?.currentSemester})
                </p>
              </div>
              <div className="p-3 rounded-xl bg-gray-900/70 border border-gray-800 col-span-2">
                <p className="text-xs text-gray-400">Admission Year</p>
                <p className="font-semibold">{student?.admissionYear}</p>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-800">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Mobile Number</label>
                <input
                  type="text"
                  value={contact.mobileNumber}
                  onChange={(e) => setContact({ ...contact, mobileNumber: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Date of Birth</label>
                <input
                  type="text"
                  placeholder="DD/MM/YYYY"
                  value={contact.dob}
                  onChange={(e) => setContact({ ...contact, dob: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 font-semibold text-sm disabled:opacity-50"
            >
              <Save size={16} />
              <span>{savingProfile ? 'Saving...' : 'Update Contact Details'}</span>
            </button>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="glass-card rounded-2xl p-6 border border-gray-800/80 space-y-5 h-fit"
          >
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Lock size={18} className="text-blue-400" />
              <span>Change Password</span>
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Current Password</label>
                <input
                  required
                  type="password"
                  value={passwords.currentPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, currentPassword: e.target.value })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">New Password (min 6 chars)</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Confirm New Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={passwords.confirmPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, confirmPassword: e.target.value })
                  }
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {savingPassword ? 'Updating...' : 'Change Password'}
            </button>
          </form>
        </div>
      )}
    </PortalLayout>
  );
}
