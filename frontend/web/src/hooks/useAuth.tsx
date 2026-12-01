import { can, type Permission } from '@cdp/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, PERMISSION_DENIED, SESSION_LOST, type User } from '../services/api';

type AuthState = {
  user: User | null;
  loading: boolean;
  /** La sesión terminó sin que la persona saliera (venció, o un admin desactivó la cuenta). */
  sessionEnded: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  allowed: (p: Permission) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

const sameUser = (a: User | null, b: User) => a?.id === b.id && a.role === b.role && a.email === b.email;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);

  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // La API toma el rol de la base en cada petición: si un admin lo cambia, el menú se pone al día al
  // recibir un 403 o al volver a la pestaña. Un fallo de red no cierra la sesión; solo un 401.
  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    const onLost = () => {
      if (userRef.current) setSessionEnded(true);
      setUser(null);
    };
    const refresh = () =>
      api<{ user: User }>('/auth/me')
        .then((r) => setUser((prev) => (sameUser(prev, r.user) ? prev : r.user)))
        .catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 401) onLost();
        });
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener(SESSION_LOST, onLost);
    window.addEventListener(PERMISSION_DENIED, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(SESSION_LOST, onLost);
      window.removeEventListener(PERMISSION_DENIED, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ user: User }>('/auth/login', { method: 'POST', json: { email, password } });
    setSessionEnded(false);
    setUser(r.user);
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setSessionEnded(false);
    setUser(null);
  }, []);

  const allowed = useCallback((p: Permission) => !!user && can(user.role, p), [user]);

  const value = useMemo(
    () => ({ user, loading, sessionEnded, login, logout, allowed }),
    [user, loading, sessionEnded, login, logout, allowed],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fuera de AuthProvider');
  return ctx;
}
