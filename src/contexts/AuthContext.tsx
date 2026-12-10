import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { Profile } from '../types/nostaltv';

interface SessionResponse {
  authenticated: boolean;
  user: Profile | null;
  needsAdminSetup: boolean;
  passcodeConfigured: boolean;
}

interface AuthResponse {
  token: string;
  user: Profile;
  needsAdminSetup?: boolean;
}

interface AuthContextValue {
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
  authError: string | null;
  needsAdminSetup: boolean;
  passcodeConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  claimAdmin: (email: string, password: string, fullName: string) => Promise<void>;
  signInWithPasscode: (passcode: string, email?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean>(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await apiRequest<SessionResponse>('/api/auth/session');
      setProfile(res.authenticated ? res.user : null);
      setNeedsAdminSetup(Boolean(res.needsAdminSetup));
      setPasscodeConfigured(Boolean(res.passcodeConfigured));
      setAuthError(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao verificar sessão.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setProfile(res.user);
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    setAuthError(null);
    const res = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    setAuthToken(res.token);
    setProfile(res.user);
  };

  const claimAdmin = async (email: string, password: string, fullName: string) => {
    setAuthError(null);
    const res = await apiRequest<AuthResponse>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    setAuthToken(res.token);
    setProfile(res.user);
    setNeedsAdminSetup(false);
  };

  const signInWithPasscode = async (passcode: string, email?: string) => {
    setAuthError(null);
    const res = await apiRequest<AuthResponse>('/api/auth/admin-passcode', {
      method: 'POST',
      body: JSON.stringify({ passcode, email }),
    });
    setAuthToken(res.token);
    setProfile(res.user);
  };

  const signOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' }, true);
    } finally {
      setAuthToken(null);
      setProfile(null);
    }
  };

  const refreshProfile = async () => {
    await loadSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user: profile,
        profile,
        loading,
        authError,
        needsAdminSetup,
        passcodeConfigured,
        signIn,
        signUp,
        claimAdmin,
        signInWithPasscode,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
