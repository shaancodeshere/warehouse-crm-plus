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
    <aside
      aria-label="Senior Manager Approval Queue"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[86dvh] rounded-t-2xl border-t border-slate-300 bg-white shadow-2xl lg:static lg:inset-auto lg:z-auto lg:max-h-[calc(100dvh-160px)] lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-xs flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Approval Queue ({pending.length} Pending)
            </h2>
            <p className="text-[11px] text-slate-500">
              Senior Manager review of Before → After floor diffs
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Approval Queue"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {!canApprove && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-900">
          Viewing in read-only mode. Switch to <strong>Senior Manager</strong> to Approve or Reject changes.
        </div>
      )}

      <div className="panel-scroll p-3 space-y-3 text-xs flex-1">
        {pending.length === 0 ? (
          <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-5 text-center text-emerald-800">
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
                className="rounded-xl border border-amber-300 bg-amber-50/40 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-950 uppercase">
                      {req.action_type}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {req.stack_id}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {(after ?? before)?.sku}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onHighlightStack(req.stack_id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <LocateFixed className="h-3 w-3 text-blue-600" aria-hidden="true" />
                    <span>Highlight</span>
                  </button>
                </div>

                <div className="text-[11px] text-slate-600 flex items-center gap-1">
                  <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  <span>
                    By <strong>{req.submitted_by}</strong> ·{' '}
                    {new Date(req.submitted_at).toLocaleString()}
                  </span>
                </div>

                {/* Before -> After Diff Box */}
                <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5 text-[11px]">
                  <div>
                    <span className="font-bold uppercase text-[9px] text-rose-600 mr-1.5">
                      Before:
                    </span>
                    <span className="font-mono text-slate-700">
                      {formatSnapSummary(before)}
                    </span>
                  </div>
                  <div className="border-t border-slate-100 pt-1">
                    <span className="font-bold uppercase text-[9px] text-emerald-700 mr-1.5">
                      After:
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatSnapSummary(after)}
                    </span>
                  </div>
                </div>

                {canApprove && (
                  <>
                    {isRejecting ? (
                      <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5">
                        <label
                          htmlFor={`reject-reason-${req.id}`}
                          className="block text-[11px] font-semibold text-rose-900"
                        >
                          Rejection Reason (reverts stack to Before snapshot)
                        </label>
                        <input
                          id={`reject-reason-${req.id}`}
                          type="text"
                          value={reasonText}
                          onChange={(e) => setReasonText(e.target.value)}
                          placeholder="e.g. Wrong SKU bay or FIFO mismatch"
                          className="w-full rounded-md border border-rose-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmReject(req)}
                            className="flex-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                          >
                            Confirm Reject &amp; Revert
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setReasonText('');
                            }}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveClick(req)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(req.id);
                            setReasonText('');
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Recent Decisions
            </div>
            {recentReviewed.map((req) => (
              <div
                key={req.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2"
              >
                <div className="min-w-0 truncate">
                  <span
                    className={`font-bold uppercase mr-1.5 ${
                      req.status === 'approved' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {req.status}
                  </span>
                  <span className="font-mono font-semibold text-slate-800">
                    {req.stack_id}
                  </span>{' '}
                  <span className="text-slate-500">({req.action_type})</span>
                  {req.rejection_reason && (
                    <span className="text-rose-600 ml-1">— {req.rejection_reason}</span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {req.reviewed_by}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
