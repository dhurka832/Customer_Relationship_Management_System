import { createContext, useContext, useEffect, useState } from 'react';
import { clearTokens, crmApi, getAccessToken, setTokens } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function restoreSession() {
      if (!getAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const me = await crmApi.me();
        setUser(me);
      } catch {
        clearTokens();
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    restoreSession();
  }, []);

  async function login(username, password) {
    const res = await crmApi.login(username, password);
    setTokens(res.access, res.refresh);
    setUser(res.user);
    return res.user;
  }

  async function register(username, password, password2) {
    const res = await crmApi.register(username, password, password2);
    setTokens(res.access, res.refresh);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    clearTokens();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
