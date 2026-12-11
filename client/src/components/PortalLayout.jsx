import { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  IndianRupee,
  History,
  User as UserIcon,
  ShieldCheck,
  Users,
  Layers,
  BarChart3,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from './ConfirmDialog';

export default function PortalLayout({ children, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingPaymentCount, setPendingPaymentCount] = useState(0);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const isAdmin = user?.role === 'admin';

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await axios.get('/api/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
      if (isAdmin) {
        const statsRes = await axios.get('/api/admin/stats');
        setPendingPaymentCount(statsRes.data.pendingPaymentOrders || 0);
      }
    } catch {
      // silent background poll failure
    }
  }, [user, isAdmin]);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  const markRead = async (id, link) => {
    try {
      await axios.put(`/api/notifications/${id}/read`);
      fetchNotifications();
      setNotifOpen(false);
      if (link) navigate(link);
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await axios.put('/api/notifications/read-all');
      fetchNotifications();
    } catch {
      // ignore
    }
  };

  const studentNav = [
    { to: '/student-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/fees', label: 'Fee Breakdown', icon: IndianRupee },
    { to: '/student/pay', label: 'Make Payment', icon: IndianRupee },
    { to: '/student/history', label: 'Payment History', icon: History },
    { to: '/student/profile', label: 'My Profile', icon: UserIcon },
  ];

  const adminNav = [
    { to: '/admin-dashboard', label: 'Admin Overview', icon: LayoutDashboard },
    {
      to: '/admin/verify-payments',
      label: 'Payment History',
      icon: ShieldCheck,
      badge: pendingPaymentCount,
    },
    { to: '/admin/students', label: 'Students', icon: Users },
    { to: '/admin/fees', label: 'Fee Management', icon: Layers },
    { to: '/admin/reports', label: 'Reports & Audits', icon: BarChart3 },
  ];

  const links = isAdmin ? adminNav : studentNav;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-gray-800/80 flex items-center gap-3">
        <img
          src="/fee-portal-logo.png"
          alt="Fee Management Portal"
          className="w-10 h-10 rounded-xl bg-white p-1 object-contain shrink-0"
        />
        <div className="min-w-0">
          <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent truncate">
            Fee Management Portal
          </h1>
          <p className="text-[11px] text-gray-400 truncate">Institution fee services</p>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600/25 to-purple-600/25 text-white border border-purple-500/40 shadow-lg shadow-purple-500/10'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon size={18} className="text-purple-400 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-gray-800/80 space-y-3">
        <div className="p-3 rounded-xl bg-white/5 border border-white/10">
          <p className="text-xs text-gray-400 uppercase tracking-wider">
            {isAdmin ? 'Administrator' : user?.rollNumber || 'Student'}
          </p>
          <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
          <p className="text-xs text-gray-400 truncate">{user?.email}</p>
        </div>
        <button
          onClick={() => setConfirmLogout(true)}
          className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border border-red-500/20"
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#070912] to-[#04050a] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 glass border-r border-gray-800/80 z-40">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25, stiffness: 260 }}
              className="relative w-72 max-w-[85vw] bg-gray-950 border-r border-gray-800 z-10 h-full"
            >
              <button
                onClick={() => setSidebarOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-white bg-gray-900"
              >
                <X size={18} />
              </button>
              <SidebarContent />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="glass sticky top-0 z-30 border-b border-gray-800/80 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-gray-900 border border-gray-800 text-gray-300 hover:text-white"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <h2 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent truncate">
              {title || 'Fee Management Portal'}
            </h2>
          </div>

          <div className="flex items-center gap-3 relative">
            {/* Notification Bell */}
            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2.5 rounded-xl bg-gray-900/70 hover:bg-gray-800 border border-gray-800 text-gray-300 hover:text-white transition-colors"
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-purple-600 text-[10px] font-bold flex items-center justify-center text-white shadow-lg">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  className="absolute right-0 top-12 w-80 sm:w-96 bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden z-50"
                >
                  <div className="p-3.5 border-b border-gray-800 flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                      >
                        <CheckCheck size={14} /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-800/70">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-gray-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          onClick={() => markRead(n._id, n.link)}
                          className={`w-full text-left p-3.5 hover:bg-white/5 transition-colors flex gap-3 ${
                            !n.isRead ? 'bg-purple-500/5' : ''
                          }`}
                        >
                          <span
                            className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                              !n.isRead ? 'bg-purple-400' : 'bg-gray-700'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-white">{n.title}</p>
                            <p className="text-xs text-gray-400 mt-0.5 leading-snug">{n.message}</p>
                            <p className="text-[10px] text-gray-500 mt-1">
                              {new Date(n.createdAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-900/70 border border-gray-800 text-xs">
              <UserIcon size={15} className="text-purple-400" />
              <span className="font-medium text-gray-200">{user?.name}</span>
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 uppercase text-[10px] font-bold">
                {user?.role}
              </span>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Confirm Logout"
        message="Are you sure you want to sign out of the Fee Management Portal?"
        confirmText="Logout"
        variant="danger"
        onConfirm={async () => {
          setConfirmLogout(false);
          await logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
