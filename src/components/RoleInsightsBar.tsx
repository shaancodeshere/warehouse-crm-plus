'use client';

import {
  AlertTriangle,
  BarChart3,
  Eye,
  Lock,
  ReceiptText,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { diffDaysPlainDate, getTodayPlainDate } from '@/lib/dates';
import type { FloorSummary } from '@/lib/fifo';
import type { StackComputed, UserRole } from '@/lib/types';

interface RoleInsightsBarProps {
  role: UserRole;
  stacks: StackComputed[];
  summary: FloorSummary;
  pendingCount: number;
  onSelectStack: (stackId: string) => void;
  onOpenApprovals: () => void;
  onOpenInboundOutbound: () => void;
}

export function RoleInsightsBar({
  role,
  stacks,
  summary,
  pendingCount,
  onSelectStack,
  onOpenApprovals,
  onOpenInboundOutbound,
}: RoleInsightsBarProps) {
  const today = getTodayPlainDate();
  const moveFirstStacks = stacks.filter((s) => s.moveFirst);
  const urgentExpiries = stacks
    .filter((s) => diffDaysPlainDate(s.expiryDate, today) <= 105)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const pendingStacksCount = stacks.filter((s) => s.status === 'pending').length;

  if (role === 'floor_manager') {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-[#D9F93E] px-2.5 py-0.5 font-display font-bold text-[#1A171A]">
            Floor Manager Workspace
          </span>
          <span className="text-[#4B5563] dark:text-[#9CA3AF] font-tabular">
            <strong className="text-[#1A171A] dark:text-[#F9FAFB]">{moveFirstStacks.length}</strong> active{' '}
            <span className="font-semibold text-amber-700 dark:text-amber-400">MOVE FIRST</span> piles ·{' '}
            <strong className="text-amber-700 dark:text-amber-400">{pendingStacksCount}</strong> pending Senior Manager approval
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenInboundOutbound}
            className="inline-flex items-center gap-1 rounded-xl bg-[#D9F93E] px-3 py-1 font-display font-bold text-[#1A171A] hover:brightness-95 cursor-pointer"
          >
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inbound &amp; Outbound</span>
          </button>
          {urgentExpiries[0] && (
            <button
              type="button"
              onClick={() => onSelectStack(urgentExpiries[0].id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 px-2.5 py-1 font-display font-semibold text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>
                Earliest Expiry: {urgentExpiries[0].id} ({urgentExpiries[0].sku})
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (role === 'senior_manager') {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-[#1A171A] dark:bg-[#1A171A] px-2.5 py-0.5 font-display font-bold text-[#D9F93E]">
            Senior Manager Authority
          </span>
          <span className="text-[#1A171A] dark:text-[#F9FAFB] font-medium font-tabular">
            {pendingCount > 0
              ? `${pendingCount} pending change${pendingCount === 1 ? '' : 's'} require approval`
              : 'All floor changes authorised'}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenApprovals}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9F93E] px-3.5 py-1.5 font-display font-bold text-[#1A171A] hover:brightness-95 cursor-pointer"
        >
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Review Approval Queue ({pendingCount})</span>
        </button>
      </div>
    );
  }

  if (role === 'operations_manager') {
    const zones = ['A', 'B', 'C', 'D', 'E'] as const;
    const capacities: Record<(typeof zones)[number], number> = {
      A: 371,
      B: 90,
      C: 36,
      D: 32,
      E: 32,
    };
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-sky-100 dark:bg-sky-500/20 px-2.5 py-0.5 font-display font-bold text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-500/30 inline-flex items-center gap-1">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Operations Overview
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Read-only across all views
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {zones.map((z) => {
            const zInfo = summary.zoneCoverage[z];
            const pct = (zInfo.sqFt / capacities[z]) * 100;
            return (
              <span
                key={z}
                className="rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] dark:bg-[#1A171A] dark:border-[#332F33] px-2 py-0.5 font-tabular text-[11px] text-[#1A171A] dark:text-[#F9FAFB]"
              >
                <strong>Z-{z}:</strong> {pct.toFixed(0)}% ({zInfo.stacks}p / {zInfo.cases}c)
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  // Billing Manager Isolation Banner
  const estimatedCaseRevenue = summary.totalCases * 12.5;
  return (
    <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/15 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-emerald-700 px-2.5 py-0.5 font-display font-bold text-white inline-flex items-center gap-1">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Billing Isolation Active
        </span>
        <span className="text-emerald-950 dark:text-emerald-100 font-medium">
          Unapproved additions &amp; pending edits hidden — totals computed strictly from last{' '}
          <strong>Senior Manager-approved</strong> snapshots.
        </span>
      </div>
      <div className="font-tabular text-emerald-950 dark:text-emerald-200 inline-flex items-center gap-2">
        <ReceiptText className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        <span>
          Approved Space: <strong>{summary.occupiedSqFt.toFixed(1)} sq ft</strong> · Invoice Basis:{' '}
          <strong>
            ${estimatedCaseRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </strong>
        </span>
      </div>
    </div>
  );
}
