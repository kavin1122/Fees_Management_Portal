import { useAuth } from '../context/AuthContext';
import { LogOut, User as UserIcon } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="glass sticky top-0 z-50 p-4 shadow-lg border-b border-gray-800">
      <div className="container mx-auto flex justify-between items-center">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          Fee Management Portal
        </h1>
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2 text-gray-300">
            <UserIcon size={20} className="text-purple-400" />
            <span className="font-medium">{user?.name} ({user?.role})</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center space-x-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-2 rounded-lg transition-all border border-red-500/20"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
