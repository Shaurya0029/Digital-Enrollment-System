import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import api from "../api";
import type { Role } from "../constants/roles";
import { isValidRole } from "../constants/roles";

interface AuthUser {
  id?: number;
  name?: string;
  email?: string;
  role: Role;
}

interface AuthContextValue {
  token: string | null;
  role: Role | null;
  user: AuthUser | null;
  loading: boolean;
  login: (emailOrId: string, password: string) => Promise<{ role: Role }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredRole(): Role | null {
  const stored = localStorage.getItem("role");
  return isValidRole(stored) ? stored : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [role, setRole] = useState<Role | null>(readStoredRole());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const currentToken = localStorage.getItem("token");
    if (!currentToken) {
      setToken(null);
      setRole(null);
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.getMe();
      const dbUser = res?.user;
      if (dbUser && isValidRole(dbUser.role)) {
        setToken(currentToken);
        setRole(dbUser.role);
        setUser({ id: dbUser.id, name: dbUser.name, email: dbUser.email, role: dbUser.role });
        localStorage.setItem("role", dbUser.role);
        if (res?.employee?.id) localStorage.setItem("employeeId", String(res.employee.id));
      } else {
        clearAuth();
      }
    } catch {
      clearAuth();
    } finally {
      setLoading(false);
    }
  }, []);

  function clearAuth() {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("employeeId");
    setToken(null);
    setRole(null);
    setUser(null);
  }

  useEffect(() => {
    hydrate();

    function onAuthChange() {
      hydrate();
    }
    window.addEventListener("auth-change", onAuthChange);
    window.addEventListener("storage", onAuthChange);
    return () => {
      window.removeEventListener("auth-change", onAuthChange);
      window.removeEventListener("storage", onAuthChange);
    };
  }, [hydrate]);

  async function login(emailOrId: string, password: string) {
    const res = await api.login(emailOrId, password);
    if (!res?.token || !isValidRole(res.role)) {
      throw new Error("Login response missing token or role");
    }
    localStorage.setItem("token", res.token);
    localStorage.setItem("role", res.role);
    setToken(res.token);
    setRole(res.role);
    await hydrate();
    return { role: res.role as Role };
  }

  function logout() {
    clearAuth();
    window.dispatchEvent(new Event("auth-change"));
  }

  return (
    <AuthContext.Provider value={{ token, role, user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
