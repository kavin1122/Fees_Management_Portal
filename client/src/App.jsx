import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import StudentDashboard from './pages/StudentDashboard';
import StudentFeesPage from './pages/student/StudentFeesPage';
import StudentMakePaymentPage from './pages/student/StudentMakePaymentPage';
import StudentHistoryPage from './pages/student/StudentHistoryPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import AdminDashboard from './pages/AdminDashboard';
import AdminVerifyPaymentsPage from './pages/admin/AdminVerifyPaymentsPage';
import AdminStudentsPage from './pages/admin/AdminStudentsPage';
import AdminFeesPage from './pages/admin/AdminFeesPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';

const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070912] text-white">
        <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={`/${user.role}-dashboard`} replace />;
  }
  return children;
};

function App() {
  const { user } = useAuth();

  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={!user ? <LoginPage /> : <Navigate to={`/${user.role}-dashboard`} replace />}
        />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

        {/* Student Protected Routes */}
        <Route
          path="/student-dashboard"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/fees"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentFeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/pay"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentMakePaymentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/history"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/profile"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Admin Protected Routes */}
        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/verify-payments"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminVerifyPaymentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/students"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminStudentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/fees"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminFeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminReportsPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
