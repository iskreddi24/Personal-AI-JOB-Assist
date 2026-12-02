import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  claimOrVerifyOwner,
  ensureInitialJobSourcesAndConfig,
  logAuditEvent,
} from '../lib/firestoreStore';

interface AuthContextValue {
  user: User | null;
  idToken: string | null;
  gmailAccessToken: string | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  connectGmailOAuth: () => Promise<void>;
  disconnectGmail: () => void;
  logout: () => Promise<void>;
  apiFetch: <T = any>(path: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onIdTokenChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIdToken(null);
        setLoading(false);
        return;
      }

      try {
        await claimOrVerifyOwner(firebaseUser);
        const token = await firebaseUser.getIdToken();
        setUser(firebaseUser);
        setIdToken(token);
        setAuthError(null);
        await ensureInitialJobSourcesAndConfig(firebaseUser.uid);
      } catch (err: any) {
        setAuthError(
          err?.message || 'Access denied: Unable to verify workspace owner account.'
        );
        await signOut(auth);
        setUser(null);
        setIdToken(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await claimOrVerifyOwner(cred.user);
      const token = await cred.user.getIdToken();
      setUser(cred.user);
      setIdToken(token);
      await ensureInitialJobSourcesAndConfig(cred.user.uid);
      await logAuditEvent(cred.user.uid, 'OWNER_SIGN_IN', 'auth', cred.user.uid);
    } catch (err: any) {
      setAuthError(err?.message || 'Google Sign-In failed.');
      await signOut(auth).catch(() => {});
      setUser(null);
      setIdToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const connectGmailOAuth = useCallback(async () => {
    const gmailProvider = new (googleProvider.constructor as any)();
    gmailProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
    gmailProvider.addScope('https://www.googleapis.com/auth/gmail.send');
    gmailProvider.setCustomParameters({ prompt: 'consent' });

    const { GoogleAuthProvider } = await import('firebase/auth');
    const result = await signInWithPopup(auth, gmailProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google OAuth did not return a Gmail access token.');
    }
    setGmailAccessToken(credential.accessToken);
    if (result.user) {
      await logAuditEvent(result.user.uid, 'GMAIL_OAUTH_CONNECTED', 'integration');
    }
  }, []);

  const disconnectGmail = useCallback(() => {
    setGmailAccessToken(null);
  }, []);

  const logout = useCallback(async () => {
    if (user) {
      await logAuditEvent(user.uid, 'OWNER_SIGN_OUT', 'auth', user.uid).catch(() => {});
    }
    await signOut(auth);
    setUser(null);
    setIdToken(null);
    setGmailAccessToken(null);
  }, [user]);

  const apiFetch = useCallback(
    async <T = any>(path: string, init?: RequestInit): Promise<T> => {
      const currentUser = auth.currentUser;
      const freshToken = currentUser ? await currentUser.getIdToken() : idToken;
      if (!freshToken) {
        throw new Error('Authentication required. Please sign in.');
      }

      const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
      const headers = new Headers(init?.headers || {});
      headers.set('Authorization', `Bearer ${freshToken}`);
      if (!isFormData && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (gmailAccessToken && !headers.has('X-Gmail-Token')) {
        headers.set('X-Gmail-Token', gmailAccessToken);
      }

      const res = await fetch(path, { ...init, headers });
      if (!res.ok) {
        let message = `Request failed (HTTP ${res.status})`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {
          // fallback
        }
        throw new Error(message);
      }

      const contentType = res.headers.get('content-type') || '';
      if (
        contentType.includes('application/pdf') ||
        contentType.includes('application/vnd.openxmlformats-officedocument')
      ) {
        return (await res.blob()) as unknown as T;
      }
      return (await res.json()) as T;
    },
    [idToken, gmailAccessToken]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        idToken,
        gmailAccessToken,
        loading,
        authError,
        signInWithGoogle,
        connectGmailOAuth,
        disconnectGmail,
        logout,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
