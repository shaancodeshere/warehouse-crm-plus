'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { registerStaffAccount } from '@/lib/firestore-service';
import { ROLE_LABELS, type UserProfile, type UserRole } from '@/lib/types';

const ALL_CATEGORIES: {
  role: UserRole;
  shortLabel: string;
}[] = [
  { role: 'senior_manager', shortLabel: 'Senior' },
  { role: 'floor_manager', shortLabel: 'Floor' },
  { role: 'operations_manager', shortLabel: 'Operations' },
  { role: 'billing_manager', shortLabel: 'Billing' },
];

interface EasySwitchModalsProps {
  openStep: 'closed' | 'select_staff' | 'verify_code';
  actualUser: UserProfile;
  users: UserProfile[];
  onClose: () => void;
  onStepChange: (step: 'select_staff' | 'verify_code') => void;
  onSuccessSwitch: (staff: UserProfile) => void;
}

export function EasySwitchModals({
  openStep,
  actualUser,
  users,
  onClose,
  onStepChange,
  onSuccessSwitch,
}: EasySwitchModalsProps) {
  const step1Ref = useRef<HTMLDialogElement | null>(null);
  const step2Ref = useRef<HTMLDialogElement | null>(null);

  const isActualSenior = actualUser.role === 'senior_manager';

  // Non-senior users default to Senior Manager category; Senior Manager defaults to Floor Manager
  const [category, setCategory] = useState<UserRole>(
    isActualSenior ? 'floor_manager' : 'senior_manager'
  );
  const [selectedUid, setSelectedUid] = useState<string>('');
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  // Exclude the currently logged-in user from their own switch list
  const staffInCategory = users.filter(
    (u) => u.role === category && u.uid !== actualUser.uid
  );
  const selectedStaff =
    staffInCategory.find((u) => u.uid === selectedUid) ??
    staffInCategory[0] ??
    null;

  // Top-Down Frictionless Rule:
  // Senior Manager -> Any Junior Role skips 4-digit Access Code completely!
  // Junior -> Senior or Peer Role (or Senior -> another Senior) requires 4-digit Access Code!
  const requiresAccessCode =
    !isActualSenior || selectedStaff?.role === 'senior_manager';

  useEffect(() => {
    const d1 = step1Ref.current;
    const d2 = step2Ref.current;
    if (!d1 || !d2) return;

    if (openStep === 'select_staff') {
      if (d2.open) d2.close();
      if (!d1.open) d1.showModal();
    } else if (openStep === 'verify_code') {
      if (d1.open) d1.close();
      if (!d2.open) d2.showModal();
    } else {
      if (d1.open) d1.close();
      if (d2.open) d2.close();
    }
  }, [openStep]);

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    if (!requiresAccessCode) {
      // Top-down frictionless switch: Senior Manager -> Junior role immediately
      onSuccessSwitch(selectedStaff);
      return;
    }

    setEnteredCode('');
    setCodeError(null);
    onStepChange('verify_code');
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    const expected = (selectedStaff.accessCode ?? '').trim();
    if (!expected) {
      setCodeError(
        'This user does not have an active 4-digit Access Code yet. Ask them to sign in once.'
      );
      return;
    }
    if (enteredCode.trim() !== expected) {
      setCodeError(
        'Incorrect 4-digit Access Code. Check the staff member’s top bar badge.'
      );
      return;
    }
    onSuccessSwitch(selectedStaff);
  };

  const visibleCategories = isActualSenior
    ? ALL_CATEGORIES.filter((c) => c.role !== 'senior_manager')
    : ALL_CATEGORIES;

  return (
    <>
      {/* Popup 1: Category & Staff Selection */}
      <dialog
        ref={step1Ref}
        aria-labelledby="easy-switch-step1-title"
        onClose={() => {
          if (openStep === 'select_staff') onClose();
        }}
        onClick={(e) => {
          if (e.target === step1Ref.current) onClose();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h1
              id="easy-switch-step1-title"
              className="text-sm font-bold text-slate-900"
            >
              Easy Account Switch
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Easy Switch"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleStep1Submit} className="p-5 space-y-4 text-xs">
          <div>
            <span className="block font-bold text-slate-700 mb-2">
              1. Pick Role Category
            </span>
            <div
              className={`grid gap-2 ${
                visibleCategories.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
              }`}
            >
              {visibleCategories.map((opt) => {
                const active = category === opt.role;
                return (
                  <button
                    key={opt.role}
                    type="button"
                    onClick={() => {
                      setCategory(opt.role);
                      setSelectedUid('');
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold">{opt.shortLabel}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {ROLE_LABELS[opt.role]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="switch-staff-select"
              className="block font-bold text-slate-700 mb-1.5"
            >
              2. Select {ROLE_LABELS[category]} Staff Member
            </label>
            {staffInCategory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-slate-500">
                No other registered accounts found under{' '}
                <strong>{ROLE_LABELS[category]}</strong>.
              </div>
            ) : (
              <>
                <select
                  id="switch-staff-select"
                  value={selectedStaff?.uid ?? ''}
                  onChange={(e) => setSelectedUid(e.target.value)}
                  autoFocus
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {staffInCategory.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.isOnline ? '● Online' : '● Offline'} — {u.name} (
                      {u.email})
                    </option>
                  ))}
                </select>

                <ul className="mt-2.5 max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {staffInCategory.map((u) => {
                    const isPicked = selectedStaff?.uid === u.uid;
                    return (
                      <li key={u.uid}>
                        <button
                          type="button"
                          onClick={() => setSelectedUid(u.uid)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer ${
                            isPicked ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                u.isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                              title={u.isOnline ? 'Online' : 'Offline'}
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900">
                                {u.name}
                              </div>
                              <div className="truncate text-[10px] text-slate-500">
                                {u.email}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold shrink-0 ${
                              u.isOnline ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {u.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
            {isActualSenior ? (
              <span className="text-emerald-800 font-medium">
                Senior Manager privilege: switching into junior staff views skips the 4-digit
                Access Code check.
              </span>
            ) : (
              <span>
                4-digit Access Code verification from the target account&apos;s dashboard is
                required.
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedStaff}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
            >
              <span>
                {requiresAccessCode ? 'Enter Access Code' : 'Switch Immediately'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </dialog>

      {/* Popup 2: 4-Digit Access Code Verification (Junior -> Senior or Peer) */}
      <dialog
        ref={step2Ref}
        aria-labelledby="easy-switch-step2-title"
        onClose={() => {
          if (openStep === 'verify_code') onClose();
        }}
        onClick={(e) => {
          if (e.target === step2Ref.current) onClose();
        }}
        className="m-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h1
              id="easy-switch-step2-title"
              className="text-sm font-bold text-slate-900"
            >
              Access Code Verification
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Access Code Verification"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {selectedStaff && (
          <form onSubmit={handleVerifyCode} className="p-5 space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                    selectedStaff.isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">
                    {selectedStaff.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {ROLE_LABELS[selectedStaff.role]}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-slate-500">
                {selectedStaff.isOnline ? 'Online' : 'Offline'}
              </span>
            </div>

            <div>
              <label
                htmlFor="staff-access-code"
                className="block font-bold text-slate-700 mb-1.5"
              >
                Enter 4-Digit Access Code from {selectedStaff.name}&apos;s Dashboard
              </label>
              <input
                id="staff-access-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                autoFocus
                value={enteredCode}
                onChange={(e) => {
                  setEnteredCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setCodeError(null);
                }}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.5em] text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {codeError && (
              <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-medium text-rose-700">
                {codeError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onStepChange('select_staff')}
                className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={enteredCode.length !== 4}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verify &amp; Switch Account</span>
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

interface RegisterStaffModalProps {
  open: boolean;
  onClose: () => void;
}

export function RegisterStaffModal({ open, onClose }: RegisterStaffModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('floor_manager');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProfile, setCreatedProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const profile = await registerStaffAccount({ name, email, password, role });
      setCreatedProfile(profile);
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase: ', '')
          : 'Failed to register staff'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="register-staff-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-sky-600" aria-hidden="true" />
          <h1
            id="register-staff-title"
            className="text-sm font-bold text-slate-900"
          >
            Register New Staff Account
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Register Staff modal"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
        <div>
          <label htmlFor="reg-name" className="block font-semibold text-slate-700 mb-1">
            Staff Name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohan Verma"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="reg-role" className="block font-semibold text-slate-700 mb-1">
            Role
          </label>
          <select
            id="reg-role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-900"
          >
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="reg-email" className="block font-semibold text-slate-700 mb-1">
            Email Address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@warehouse.com"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block font-semibold text-slate-700 mb-1">
            Initial Password (min 6 chars)
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-medium text-rose-700">
            {error}
          </p>
        )}

        {createdProfile && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-950 flex items-start gap-2">
            <ShieldCheck
              className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <strong>{createdProfile.name}</strong> ({ROLE_LABELS[createdProfile.role]})
              created! Initial Access Code:{' '}
              <span className="font-mono font-black">{createdProfile.accessCode}</span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Done
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-sky-600 px-4 py-2 font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Creating...' : 'Create Staff Account'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
