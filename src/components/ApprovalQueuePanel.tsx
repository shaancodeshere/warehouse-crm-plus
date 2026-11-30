'use client';

import { useState } from 'react';
import {
  Check,
  Clock,
  LocateFixed,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { ApprovalRequest, StackSnapshot } from '@/lib/types';

interface ApprovalQueuePanelProps {
  requests: ApprovalRequest[];
  canApprove: boolean;
  onClose: () => void;
  onHighlightStack: (stackId: string) => void;
  onApprove: (req: ApprovalRequest) => Promise<void>;
  onReject: (req: ApprovalRequest, reason: string) => Promise<void>;
}

function formatSnapSummary(snap: StackSnapshot | null): string {
  if (!snap) return 'None (Removed / New)';
  return `${snap.sku} · ${snap.totalCases}c (${snap.casesAcross}×${snap.casesDeep}, ${snap.layers}L) @ (${snap.xIn}", ${snap.yIn}") ${snap.rotated ? '90°' : '0°'}`;
}

export function ApprovalQueuePanel({
  requests,
  canApprove,
  onClose,
  onHighlightStack,
  onApprove,
  onReject,
}: ApprovalQueuePanelProps) {
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const pending = requests.filter((r) => r.status === 'pending');
  const recentReviewed = requests.filter((r) => r.status !== 'pending').slice(0, 12);

  const handleApproveClick = async (req: ApprovalRequest) => {
    setBusyId(req.id);
    try {
      await onApprove(req);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (req: ApprovalRequest) => {
    setBusyId(req.id);
    try {
      await onReject(req, reasonText);
      setRejectingId(null);
      setReasonText('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Senior Manager Approval Queue"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 glass-backdrop"
    >
      <aside className="w-full max-w-2xl max-h-[88dvh] rounded-[28px] glass-surface flex flex-col overflow-hidden text-[#1A171A] dark:text-[#F9FAFB]">
        <div className="flex items-center justify-between gap-2 border-b border-white/25 dark:border-white/15 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#D9F93E] text-[#1A171A] shrink-0">
              <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                Approval Queue ({pending.length} Pending)
              </h2>
              <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Senior Manager review of Before → After floor diffs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Approval Queue"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl glass-pill text-[#4B5563] hover:text-[#1A171A] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!canApprove && (
          <div className="border-b border-amber-300/40 bg-amber-50/75 dark:bg-amber-500/15 px-5 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            Viewing in read-only mode. Switch to <strong>Senior Manager</strong> to Approve or Reject changes.
          </div>
        )}

        <div className="panel-scroll p-4 sm:p-5 space-y-3.5 text-xs flex-1">
          {pending.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-400/50 bg-emerald-500/10 p-6 text-center text-emerald-800 dark:text-emerald-200 font-medium">
              All floor changes are authorised. Zero items awaiting approval.
            </div>
          ) : (
            pending.map((req) => {
              const isBusy = busyId === req.id;
              const isRejecting = rejectingId === req.id;
              const before = req.before_snapshot;
              const after = req.after_snapshot;

              return (
                <div
                  key={req.id}
                  className="rounded-2xl glass-pill p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[#D9F93E] px-2 py-0.5 font-display text-xs font-black text-[#1A171A] uppercase">
                        {req.action_type}
                      </span>
                      <span className="font-tabular font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                        {req.stack_id}
                      </span>
                      <span className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                        {(after ?? before)?.sku}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onHighlightStack(req.stack_id);
                        onClose();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl glass-pill px-3 py-1.5 text-xs font-semibold text-[#1A171A] dark:text-[#F9FAFB] hover:bg-white/75 dark:hover:bg-white/15 cursor-pointer"
                    >
                      <LocateFixed className="h-3.5 w-3.5 text-blue-600 dark:text-[#D9F93E]" aria-hidden="true" />
                      <span>Locate on Map</span>
                    </button>
                  </div>

                  <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    <span>
                      By <strong className="text-[#1A171A] dark:text-[#F9FAFB]">{req.submitted_by}</strong> ·{' '}
                      {new Date(req.submitted_at).toLocaleString()}
                    </span>
                  </div>

                  {/* Before -> After Diff Box */}
                  <div className="rounded-2xl border border-white/35 dark:border-white/15 bg-white/55 dark:bg-[#1A171A]/65 p-3 space-y-2 text-xs">
                    <div>
                      <span className="font-bold uppercase text-xs text-rose-600 dark:text-rose-400 mr-1.5">
                        Before:
                      </span>
                      <span className="font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                        {formatSnapSummary(before)}
                      </span>
                    </div>
                    <div className="border-t border-white/30 dark:border-white/10 pt-2">
                      <span className="font-bold uppercase text-xs text-emerald-700 dark:text-emerald-400 mr-1.5">
                        After:
                      </span>
                      <span className="font-tabular font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
                        {formatSnapSummary(after)}
                      </span>
                    </div>
                  </div>

                  {canApprove && (
                    <>
                      {isRejecting ? (
                        <div className="space-y-2.5 rounded-2xl border border-rose-300/50 bg-rose-500/10 p-3">
                          <label
                            htmlFor={`reject-reason-${req.id}`}
                            className="block text-xs font-semibold text-rose-800 dark:text-rose-200"
                          >
                            Rejection Reason (reverts stack to Before snapshot)
                          </label>
                          <input
                            id={`reject-reason-${req.id}`}
                            type="text"
                            value={reasonText}
                            onChange={(e) => setReasonText(e.target.value)}
                            placeholder="e.g. Wrong SKU bay or FIFO mismatch"
                            className="w-full min-h-[42px] rounded-xl border border-rose-300/60 bg-white/85 dark:bg-[#1A171A]/85 px-3 py-2 text-xs text-[#1A171A] dark:text-[#F9FAFB]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmReject(req)}
                              className="flex-1 min-h-[44px] rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                              Confirm Reject &amp; Revert
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(null);
                                setReasonText('');
                              }}
                              className="min-h-[44px] rounded-xl glass-pill px-3.5 py-2 text-xs font-semibold text-[#1A171A] dark:text-[#F9FAFB] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApproveClick(req)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingId(req.id);
                              setReasonText('');
                            }}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })
          )}

          {/* Recent History */}
          {recentReviewed.length > 0 && (
            <div className="pt-3 border-t border-white/25 dark:border-white/15 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#4B5563] dark:text-[#9CA3AF]">
                Recent Decisions
              </div>
              {recentReviewed.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl glass-pill px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 truncate">
                    <span
                      className={`font-bold uppercase mr-1.5 ${
                        req.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span className="font-tabular font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
                      {req.stack_id}
                    </span>{' '}
                    <span className="text-[#4B5563] dark:text-[#9CA3AF]">
                      ({req.action_type})
                    </span>
                    {req.rejection_reason && (
                      <span className="text-rose-600 dark:text-rose-400 ml-1">
                        — {req.rejection_reason}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF] shrink-0">
                    {req.reviewed_by}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
