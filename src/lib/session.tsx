import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { authApi, loadAuthToken, onSessionExpired, setAuthToken, ApiError, errorMessage, type User } from "./api";

type Session = {
  user: User | null;
  checking: boolean;
  /** Set when the server could not be reached to check who is signed in. */
  problem: string | null;
  retry: () => void;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);

  const check = useCallback(async () => {
    try {
      setUser((await loadAuthToken()) ? await authApi.me() : null);
      setProblem(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) await setAuthToken(null);
      else setProblem(errorMessage(error));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    onSessionExpired(() => {
      void setAuthToken(null);
      setUser(null);
    });
    const timer = setTimeout(() => void check(), 0);
    return () => {
      clearTimeout(timer);
      onSessionExpired(null);
    };
  }, [check]);

  const value: Session = {
    user,
    checking,
    problem,
    retry: () => {
      setChecking(true);
      void check();
    },
    setUser: (next) => {
      setProblem(null);
      setUser(next);
    },
    signOut: async () => {
      // Signing out on this phone always works, also without the server.
      await authApi.logout().catch(() => setAuthToken(null));
      setProblem(null);
      setUser(null);
    },
  };
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider.");
  return value;
}

/** The signed-in user. Only for screens that are shown after signing in. */
export function useUser(): User {
  const { user } = useSession();
  if (!user) throw new Error("This screen needs a signed-in user.");
  return user;
}
