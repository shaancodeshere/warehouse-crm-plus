'use client';

import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Lock, LogIn, Mail, ShieldCheck, UserPlus, Warehouse } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import { generateAccessCode, saveUserProfile } from '@/lib/firestore-service';
import { ROLE_LABELS, type UserProfile, type UserRole } from '@/lib/types';

interface AuthScreenProps {
  /** Non-null when Firebase Auth user is signed in, but users/{uid} profile does not exist yet */
  pendingProfileUser: User | null;
  onProfileCreated: (profile: UserProfile) => void;
  onSignOut: () => void;
}

const ROLES: UserRole[] = [
  'floor_manager',
  'senior_manager',
  'operations_manager',
  'billing_manager',
];

export function AuthScreen({
  pendingProfileUser,
  onProfileCreated,
  onSignOut,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState(pendingProfileUser?.displayName ?? '');
  const [email, setEmail] = useState(pendingProfileUser?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('floor_manager');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFirstTimeProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingProfileUser) return;
    setError(null);
    setLoading(true);
    try {
      const profile: UserProfile = {
        uid: pendingProfileUser.uid,
        name:
          name.trim() ||
          pendingProfileUser.displayName ||
          pendingProfileUser.email?.split('@')[0] ||
          'Warehouse User',
        email: pendingProfileUser.email ?? email.trim(),
        role,
        canEasySwitch: role === 'senior_manager',
        isOnline: true,
        lastSeen: new Date().toISOString(),
        accessCode: generateAccessCode(),
        createdAt: new Date().toISOString(),
      };
      await saveUserProfile(profile);
      onProfileCreated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user profile');
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { auth } = getFirebaseServices();
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cleanName =
          name.trim() || email.trim().split('@')[0] || 'Warehouse Manager';
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(cred.user, { displayName: cleanName });
        const profile: UserProfile = {
          uid: cred.user.uid,
          name: cleanName,
          email: cred.user.email ?? email.trim(),
          role,
          canEasySwitch: role === 'senior_manager',
          isOnline: true,
          lastSeen: new Date().toISOString(),
          accessCode: generateAccessCode(),
          createdAt: new Date().toISOString(),
        };
        await saveUserProfile(profile);
        onProfileCreated(profile);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Authentication failed';
      setError(message.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  if (pendingProfileUser) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-100 px-4 py-8">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Complete Manager Profile
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as {pendingProfileUser.email}
              </p>
            </div>
          </div>

          <form onSubmit={handleFirstTimeProfileSubmit} className="space-y-4 text-sm">
            <div>
              <label htmlFor="setup-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="setup-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Rivera"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label htmlFor="setup-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Manager Role
              </label>
              <select
                id="setup-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]} ({r})
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Saving Profile...' : 'Save Profile & Enter Floor Map'}
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex items-center justify-center bg-slate-100 px-4 py-8">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Warehouse className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Warehouse Floor Map &amp; Inventory Platform
            </h1>
            <p className="text-xs text-slate-500">
              v1.0 · Firebase Live Multi-Device Sync &amp; Approvals
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`rounded-lg py-2 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-lg py-2 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Account</span>
          </button>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3.5 text-sm">
          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Manager Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  autoComplete="name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label htmlFor="auth-role" className="block text-xs font-semibold text-slate-700 mb-1">
                  Role
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]} ({r})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@warehouse.com"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? 'Authenticating...'
              : mode === 'signin'
                ? 'Sign In to Warehouse Platform'
                : 'Create Account & Seed / Sync Warehouse'}
          </button>
        </form>

        <p className="text-[11px] text-slate-500 text-center leading-relaxed">
          Authenticated users sync in real time with Cloud Firestore (<code>warehousecrmplus</code>).
          Role Preview Switcher remains available after login for testing all 4 roles.
        </p>
      </section>
    </main>
  );
}
