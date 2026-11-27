'use client';

import {
  ArrowLeftRight,
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Layers,
  Menu,
  Package,
  Plus,
  RotateCcw,
  Search,
  SquareActivity,
  UserCheck,
  X,
} from 'lucide-react';
import { BRANDS, BRAND_HUES } from '@/lib/catalogue';
import { TOTAL_STOCKABLE_SQ_FT } from '@/lib/facility';
import type { FloorSummary } from '@/lib/fifo';
import {
  ROLE_LABELS,
  type BrandName,
  type NavPageId,
  type UserProfile,
  type UserRole,
} from '@/lib/types';

interface TopBarProps {
  actualUser: UserProfile;
  impersonatedStaff: UserProfile | null;
  effectiveRole: UserRole;
  activePage: NavPageId;
  onOpenMobileMenu: () => void;
  onOpenEasySwitch: () => void;
  onExitEasySwitch: () => void;
  summary: FloorSummary;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  brandFilter: BrandName | 'All';
  onBrandFilterChange: (brand: BrandName | 'All') => void;
  matchingCount: number;
  matchingMoveFirstId: string | null;
  isAddingOrMoving: boolean;
  onAddStackClick: () => void;
  onOpenApprovalsClick: () => void;
  onExportJson: () => void;
  onResetDemo: () => void;
  lastUpdatedAt: string | null;
  lastAuthorisedAt: string | null;
  lastAuthorisedBy: string | null;
  pendingApprovalCount: number;
}

function formatLiveTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function TopBar({
  actualUser,
  impersonatedStaff,
  effectiveRole,
  activePage,
  onOpenMobileMenu,
  onOpenEasySwitch,
  onExitEasySwitch,
  summary,
  searchQuery,
  onSearchChange,
  brandFilter,
  onBrandFilterChange,
  matchingCount,
  matchingMoveFirstId,
  isAddingOrMoving,
  onAddStackClick,
  onOpenApprovalsClick,
  onExportJson,
  onResetDemo,
  lastUpdatedAt,
  lastAuthorisedAt,
  lastAuthorisedBy,
  pendingApprovalCount,
}: TopBarProps) {
  const hasFilter = searchQuery.trim().length > 0 || brandFilter !== 'All';
  const isBillingIsolation = effectiveRole === 'billing_manager';
  const canModifyFloor =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';
  const canSeeEasySwitch =
    actualUser.role === 'senior_manager' || actualUser.canEasySwitch === true;
  const canOpenApprovals = effectiveRole === 'senior_manager';
  const canResetDemo =
    actualUser.role === 'senior_manager' && !impersonatedStaff;

  const displayedAccessCode = actualUser.accessCode ?? '----';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm shadow-xs">
      {/* Acting-As Easy Switch Banner */}
      {impersonatedStaff && (
        <div className="bg-indigo-700 text-white px-3 py-2 sm:px-5">
          <div className="mx-auto max-w-[1600px] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <UserCheck className="h-4 w-4 shrink-0 text-indigo-200" aria-hidden="true" />
              <span>
                Acting as <strong>{impersonatedStaff.name}</strong> (
                {ROLE_LABELS[impersonatedStaff.role]}) — all submissions tagged as Senior Manager{' '}
                {actualUser.name} on behalf of {impersonatedStaff.name}
              </span>
            </div>
            <button
              type="button"
              onClick={onExitEasySwitch}
              className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-indigo-900 hover:bg-indigo-50 cursor-pointer shrink-0"
            >
              Exit Switch
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px] px-3 py-2.5 sm:px-5 space-y-2">
        {/* Row 1: Mobile Menu Trigger, Title, Access Code Badge, Easy Switch & Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  Warehouse Floor Map &amp; Inventory Platform
                </h1>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 border border-slate-200">
                  v1.0
                </span>
                <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE SYNC
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {actualUser.name} · Locked Role:{' '}
                <strong className="text-slate-700">{ROLE_LABELS[actualUser.role]}</strong> ·{' '}
                {TOTAL_STOCKABLE_SQ_FT} sq ft Stockable Floor
              </p>
            </div>
          </div>

          {/* Access Code Badge, Easy Switch & Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
              title="Share this 4-digit Access Code with the Senior Manager for Easy Account Switch"
            >
              <KeyRound className="h-3.5 w-3.5 text-slate-600 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-medium text-slate-600">Access Code:</span>
              <span className="font-mono font-black tracking-wider text-slate-900">
                {displayedAccessCode}
              </span>
            </div>

            {canSeeEasySwitch && (
              <button
                type="button"
                onClick={onOpenEasySwitch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Easy Switch</span>
              </button>
            )}

            {canModifyFloor && activePage === 'dashboard' && (
              <button
                type="button"
                onClick={onAddStackClick}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer ${
                  isAddingOrMoving
                    ? 'bg-emerald-700 ring-2 ring-emerald-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>+ Add Stack</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Download JSON inventory backup"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Export JSON</span>
            </button>

            {canResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                title="Reset Firestore to 29 demo stacks (2,009 cases)"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline">Reset Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Summary Metrics + 3 Live Top-Bar Counters */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 ${
                isBillingIsolation
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <Package className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
              <div className="flex items-baseline gap-1.5">
                <span className="text-[10px] font-semibold uppercase text-slate-500">
                  {isBillingIsolation ? 'Approved Cases:' : 'Total Cases:'}
                </span>
                <span className="font-mono text-xs font-bold text-slate-900">
                  {summary.totalCases.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-semibold uppercase text-slate-500">
                Stacks:
              </span>
              <span className="font-mono text-xs font-bold text-slate-900">
                {summary.totalStacks}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <SquareActivity className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-semibold uppercase text-slate-500">
                Coverage:
              </span>
              <span className="font-mono text-xs font-bold text-slate-900">
                {summary.coveragePct.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* 3 Live Top-Bar Counters */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-slate-500 font-medium">Last Updated:</span>
              <span className="font-mono font-bold text-slate-900">
                {formatLiveTimestamp(lastUpdatedAt)}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="text-emerald-800 font-medium">Last Authorised Update:</span>
              <span className="font-mono font-bold text-emerald-950">
                {formatLiveTimestamp(lastAuthorisedAt)}
              </span>
              {lastAuthorisedBy && (
                <span className="text-emerald-700 font-semibold">
                  ({lastAuthorisedBy})
                </span>
              )}
            </div>

            {canOpenApprovals ? (
              <button
                type="button"
                onClick={onOpenApprovalsClick}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold transition-colors cursor-pointer ${
                  pendingApprovalCount > 0
                    ? 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] ${
                    pendingApprovalCount > 0
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {pendingApprovalCount}
                </span>
              </button>
            ) : (
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold ${
                  pendingApprovalCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-mono text-[11px] font-bold">
                  {pendingApprovalCount}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Search & Brand Filter (Dashboard view) */}
        {activePage === 'dashboard' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <search className="flex flex-1 flex-wrap items-center gap-2 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="sku-search" className="sr-only">
                  Search SKU, Brand, or Pile ID
                </label>
                <input
                  id="sku-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search SKU (e.g. PEP-2L), brand, or Pile ID..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear SKU search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Filter by brand"
              >
                <button
                  type="button"
                  onClick={() => onBrandFilterChange('All')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    brandFilter === 'All'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Brands
                </button>
                {BRANDS.map((brand) => {
                  const active = brandFilter === brand;
                  const hue = BRAND_HUES[brand];
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => onBrandFilterChange(active ? 'All' : brand)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: `hsl(${hue} 76% 46%)` }}
                        aria-hidden="true"
                      />
                      <span>{brand}</span>
                    </button>
                  );
                })}
              </div>
            </search>

            {hasFilter && (
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-800 border border-blue-200">
                  {matchingCount} matching {matchingCount === 1 ? 'stack' : 'stacks'}
                  {matchingMoveFirstId ? ` · MOVE FIRST: ${matchingMoveFirstId}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onBrandFilterChange('All');
                  }}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
