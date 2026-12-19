import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  clearDriveAccessToken,
  db,
  getDriveAccessToken,
  googleProvider,
  requestDriveAccessToken,
  testConnection,
} from '../lib/firebase.ts';
import type { UserProfile } from '../types/index.ts';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  driveConnected: boolean;
  connectDrive: () => Promise<string>;
  resetDriveConnection: () => void;
  signInWithGoogle: (intendedRole?: 'guru' | 'siswa') => Promise<void>;
  logout: () => Promise<void>;
  updateProfileData: (patch: Partial<Pick<UserProfile, 'displayName' | 'nip' | 'nuptk' | 'specialty' | 'phone'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [driveConnected, setDriveConnected] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const pendingRoleRef = useRef<'guru' | 'siswa'>('guru');

  useEffect(() => {
    let active = true;
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        clearDriveAccessToken();
        setDriveConnected(false);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      // Ensure a valid, fresh ID token is attached before Firestore evaluates rules
      try {
        await nextUser.getIdToken(!nextUser.emailVerified);
      } catch (tokenErr) {
        console.warn('Gagal menyegarkan token autentikasi:', tokenErr);
      }

      if (!active) return;

      const emailLower = (nextUser.email || '').toLowerCase();
      const defaultRole: 'admin' | 'guru' | 'siswa' =
        nextUser.emailVerified && emailLower === ADMIN_EMAIL.toLowerCase()
          ? 'admin'
          : pendingRoleRef.current === 'siswa'
          ? 'siswa'
          : 'guru';

      const fallbackProfile: UserProfile = {
        uid: nextUser.uid,
        displayName: (nextUser.displayName || nextUser.email?.split('@')[0] || 'Guru').slice(0, 150),
        email: (nextUser.email || '').slice(0, 200),
        nip: '',
        nuptk: '',
        role: defaultRole,
        specialty: '',
        phone: '',
        schoolId: 'default-school',
        photoUrl: (nextUser.photoURL || '').slice(0, 500),
      };

      try {
        const ref = doc(db, 'user_profiles', nextUser.uid);
        const snap = await getDoc(ref);
        if (!active) return;

        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else if (nextUser.emailVerified) {
          await setDoc(ref, {
            ...fallbackProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (!active) return;
          setProfile(fallbackProfile);
        } else {
          setProfile(fallbackProfile);
          setAuthError('Email akun belum terverifikasi. Simpan data ke cloud memerlukan akun Google terverifikasi.');
        }
      } catch (err) {
        if (!active) return;
        const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
        console.warn('Profil pengguna tidak dapat disinkronkan dari server:', {
          code,
          emailVerified: nextUser.emailVerified,
          error: err instanceof Error ? err.message : String(err),
        });
        setProfile(fallbackProfile);
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const signInWithGoogle = async (intendedRole: 'guru' | 'siswa' = 'guru') => {
    setAuthError(null);
    pendingRoleRef.current = intendedRole;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setAuthError(msg);
      throw err;
    }
  };

  const connectDrive = async (): Promise<string> => {
    const token = await requestDriveAccessToken();
    setDriveConnected(true);
    return token;
  };

  const resetDriveConnection = () => {
    clearDriveAccessToken();
    setDriveConnected(false);
  };

  const logout = async () => {
    clearDriveAccessToken();
    setDriveConnected(false);
    await signOut(auth);
  };

  const updateProfileData = async (
    patch: Partial<Pick<UserProfile, 'displayName' | 'nip' | 'nuptk' | 'specialty' | 'phone'>>
  ) => {
    if (!user) return;
    const ref = doc(db, 'user_profiles', user.uid);
    const sanitizedPatch: Partial<Pick<UserProfile, 'displayName' | 'nip' | 'nuptk' | 'specialty' | 'phone'>> = {};
    if (patch.displayName !== undefined) sanitizedPatch.displayName = patch.displayName.slice(0, 150);
    if (patch.nip !== undefined) sanitizedPatch.nip = patch.nip.slice(0, 50);
    if (patch.nuptk !== undefined) sanitizedPatch.nuptk = patch.nuptk.slice(0, 50);
    if (patch.specialty !== undefined) sanitizedPatch.specialty = patch.specialty.slice(0, 120);
    if (patch.phone !== undefined) sanitizedPatch.phone = patch.phone.slice(0, 40);

    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...sanitizedPatch,
        updatedAt: serverTimestamp(),
      });
    } else {
      const defaultRole: 'admin' | 'guru' =
        user.emailVerified && (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() ? 'admin' : 'guru';
      await setDoc(ref, {
        uid: user.uid,
        displayName: (sanitizedPatch.displayName ?? user.displayName ?? user.email?.split('@')[0] ?? 'Guru').slice(0, 150),
        email: (user.email || '').slice(0, 200),
        nip: sanitizedPatch.nip ?? '',
        nuptk: sanitizedPatch.nuptk ?? '',
        role: defaultRole,
        specialty: sanitizedPatch.specialty ?? '',
        phone: sanitizedPatch.phone ?? '',
        schoolId: 'default-school',
        photoUrl: (user.photoURL || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setProfile((prev) => (prev ? { ...prev, ...sanitizedPatch } : prev));
  };

  const isAdmin =
    Boolean(user?.emailVerified && (user?.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) ||
    profile?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        authError,
        driveConnected,
        connectDrive,
        resetDriveConnection,
        signInWithGoogle,
        logout,
        updateProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
