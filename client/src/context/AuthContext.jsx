import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

axios.defaults.withCredentials = true;
axios.defaults.baseURL = import.meta.env.VITE_API_BASE_URL || '';

const AuthContext = createContext();

const normalizeUserName = (userData) =>
  /\s+Accounts Admin$/i.test(userData?.name || '')
    ? { ...userData, name: 'Accounts Administrator' }
    : userData;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncUserFromStorage = useCallback(() => {
    try {
      const storedUser = localStorage.getItem('userInfo');
      if (storedUser) {
        const parsed = normalizeUserName(JSON.parse(storedUser));
        if (parsed?.token) {
          axios.defaults.headers.common.Authorization = `Bearer ${parsed.token}`;
        }
        if (parsed) localStorage.setItem('userInfo', JSON.stringify(parsed));
        setUser(parsed);
      }
    } catch {
      localStorage.removeItem('userInfo');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncUserFromStorage();

    const interceptor = axios.interceptors.response.use(
      (res) => res,
      (error) => {
        if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
          localStorage.removeItem('userInfo');
          delete axios.defaults.headers.common.Authorization;
          setUser(null);
        }
        return Promise.reject(error);
      }
    );

    return () => axios.interceptors.response.eject(interceptor);
  }, [syncUserFromStorage]);

  const saveSession = (data) => {
    const normalizedData = normalizeUserName(data);
    if (normalizedData?.token) {
      axios.defaults.headers.common.Authorization = `Bearer ${normalizedData.token}`;
    }
    setUser(normalizedData);
    localStorage.setItem('userInfo', JSON.stringify(normalizedData));
  };

  const login = async (loginId, password, role) => {
    const { data } = await axios.post('/api/auth/login', { loginId, password, role });
    saveSession(data);
    return data;
  };

  const registerStudent = async (payload) => {
    const { data } = await axios.post('/api/auth/register-student', payload);
    saveSession(data);
    return data;
  };

  const logout = async () => {
    try {
      await axios.post('/api/auth/logout');
    } catch {
      // clear client state regardless
    }
    delete axios.defaults.headers.common.Authorization;
    setUser(null);
    localStorage.removeItem('userInfo');
  };

  const updateStoredUser = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem('userInfo', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, login, registerStudent, logout, loading, updateStoredUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
