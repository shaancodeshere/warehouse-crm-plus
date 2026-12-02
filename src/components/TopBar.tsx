'use client';

import {
  ArrowLeftRight,
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Menu,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { BRANDS, BRAND_HUES } from '@/lib/catalogue';
import { TOTAL_STOCKABLE_SQ_FT } from '@/lib/facility';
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
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenEasySwitch: () => void;
  onExitEasySwitch: () => void;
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

const PAGE_TITLES: Record<NavPageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Executive Bird’s-Eye Dashboard',
    subtitle: 'Valuation (₹), capacity, throughput timeline & SKU performance',
  },
  floor_map: {
    title: 'Live Floor Map & Rack Elevation',
    subtitle: `To-scale 1 ft = 12 in digital twin · ${TOTAL_STOCKABLE_SQ_FT} sq ft stockable floor`,
  },
  inbound_outbound: {
    title: 'Inbound & Outbound Logistics',
    subtitle: 'Receiving dock staging, FIFO outbound dispatch & weekly schedule board',
  },
  damaged_pieces: {
    title: 'Damaged Pieces Quarantine',
    subtitle: 'Inbound PO-linked single-bottle tracking & case equivalent monitor',
  },
};

export function TopBar({
  actualUser,
  impersonatedStaff,
  effectiveRole,
  activePage,
  sidebarOpen,
  onToggleSidebar,
  onOpenEasySwitch,
  onExitEasySwitch,
  searchQuery,
  onSearchChange,
  brandFilter,
  onBrandFilterChange,
  matchingCount,
  matchingMoveFirstId,
  isAddingOrMoving,
  onAddStackClick,
  onOpenApprovalsClick,
  onResetDemo,
  lastUpdatedAt,
  lastAuthorisedAt,
  lastAuthorisedBy,
  pendingApprovalCount,
}: TopBarProps) {
  const hasFilter = searchQuery.trim().length > 0 || brandFilter !== 'All';
  const canModifyFloor =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';
  const canOpenApprovals = effectiveRole === 'senior_manager';
  const canResetDemo =
    actualUser.role === 'senior_manager' && !impersonatedStaff;

  const displayedAccessCode = actualUser.accessCode ?? '----';
  const pageMeta = PAGE_TITLES[activePage];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] dark:border-[#332F33] bg-white/90 dark:bg-[#1A171A]/90 text-[#1A171A] dark:text-[#F9FAFB] backdrop-blur-md transition-colors">
      {/* Acting-As Easy Switch Banner */}
      {impersonatedStaff && (
        <div className="bg-[#1A171A] dark:bg-[#262326] text-white px-3 py-2 sm:px-5 border-b border-white/10 dark:border-[#332F33]">
          <div className="mx-auto max-w-[1800px] 2xl:px-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#D9F93E] text-[#1A171A]">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>
                Acting as <strong>{impersonatedStaff.name}</strong> (
                {ROLE_LABELS[impersonatedStaff.role]}) — logged as{' '}
                {actualUser.name} ({ROLE_LABELS[actualUser.role]}) on behalf of{' '}
                {impersonatedStaff.name}
              </span>
            </div>
            <button
              type="button"
              onClick={onExitEasySwitch}
              className="min-h-[36px] rounded-full bg-[#D9F93E] px-3.5 py-1 text-xs font-bold text-[#1A171A] hover:brightness-95 cursor-pointer shrink-0"
            >
              Exit Switch
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1800px] px-3 py-2.5 sm:px-6 2xl:px-10 space-y-2.5">
        {/* Row 1: Hamburger Drawer Toggle + Page Context + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? 'Close navigation drawer' : 'Open navigation drawer'}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] text-[#1A171A] hover:bg-slate-200 dark:border-[#332F33] dark:bg-[#262326] dark:text-[#F9FAFB] dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="truncate font-display text-base font-bold tracking-tight sm:text-lg 2xl:text-xl">
                  {pageMeta.title}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#D9F93E] text-[#1A171A] px-2.5 py-0.5 font-tabular text-xs leading-tight font-bold">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1A171A] animate-pulse" />
                  LIVE SYNC
                </span>
              </div>
              <p className="text-xs leading-snug truncate text-[#4B5563] dark:text-[#9CA3AF]">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active Role Presence + 4-digit Access Code Pill */}
            <div
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] text-[#1A171A] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#F9FAFB] px-3 py-1.5 text-xs"
              title="Active role and your 4-digit Access Code for Easy Account Switch"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-medium truncate max-w-[110px] sm:max-w-[150px]">
                {ROLE_LABELS[effectiveRole]}
              </span>
              <span className="text-[#4B5563] dark:text-[#9CA3AF]">·</span>
              <KeyRound className="h-3.5 w-3.5 text-[#4B5563] dark:text-[#9CA3AF] shrink-0" aria-hidden="true" />
              <span className="font-tabular font-bold tracking-wider">
                {displayedAccessCode}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenEasySwitch}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white text-[#1A171A] hover:bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#F9FAFB] dark:hover:bg-white/10 px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Easy Switch</span>
            </button>

            {canModifyFloor && activePage === 'floor_map' && (
              <button
                type="button"
                onClick={onAddStackClick}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  isAddingOrMoving
                    ? 'bg-[#1A171A] text-[#D9F93E] ring-2 ring-[#D9F93E] dark:bg-[#262326]'
                    : 'bg-[#D9F93E] text-[#1A171A] hover:brightness-95 shadow-xs'
                }`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>+ Add Stack</span>
              </button>
            )}

            <span
              title="Export card coming soon"
              className="inline-flex cursor-not-allowed"
            >
              <button
                type="button"
                disabled={true}
                aria-disabled="true"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white text-[#1A171A] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#F9FAFB] px-3 py-1.5 text-xs font-semibold opacity-50 cursor-not-allowed pointer-events-none"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Export JSON</span>
              </button>
            </span>

            {canResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563] hover:bg-slate-200 dark:border-[#332F33] dark:bg-[#262326] dark:text-[#9CA3AF] dark:hover:bg-white/10 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                title="Reset Firestore to 29 demo stacks (2,009 cases)"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline">Reset Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: 3 Live Sync Counters + Quick Search (on Floor Map) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] dark:border-[#332F33] pt-2">
          <div className="flex flex-wrap items-center gap-2 text-xs leading-snug">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#9CA3AF] px-3 py-1">
              <Clock className="h-3.5 w-3.5 opacity-70 shrink-0" aria-hidden="true" />
              <span>Last Updated:</span>
              <span className="font-tabular font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                {formatLiveTimestamp(lastUpdatedAt)}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200 px-3 py-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
              <span>Last Authorised Update:</span>
              <span className="font-tabular font-bold">
                {formatLiveTimestamp(lastAuthorisedAt)}
              </span>
              {lastAuthorisedBy && (
                <span className="font-semibold opacity-80">({lastAuthorisedBy})</span>
              )}
            </div>

            {canOpenApprovals ? (
              <button
                type="button"
                onClick={onOpenApprovalsClick}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 font-bold transition-colors cursor-pointer ${
                  pendingApprovalCount > 0
                    ? 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#9CA3AF] dark:hover:bg-white/10'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-tabular text-xs leading-snug ${
                    pendingApprovalCount > 0
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-[#F9FAFB]'
                  }`}
                >
                  {pendingApprovalCount}
                </span>
              </button>
            ) : (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
                  pendingApprovalCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200'
                    : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563] dark:border-[#332F33] dark:bg-[#262326] dark:text-[#9CA3AF]'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-tabular text-xs leading-snug font-bold">
                  {pendingApprovalCount}
                </span>
              </div>
            )}
          </div>

          {activePage === 'floor_map' && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <search className="flex items-center gap-1.5 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5563] dark:text-[#9CA3AF]"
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
                    placeholder="Search SKU, brand, Pile ID..."
                    className="w-full min-h-[40px] rounded-full border border-[#E5E7EB] bg-white py-1.5 pl-9 pr-8 text-xs text-[#1A171A] placeholder:text-[#4B5563] focus:border-[#1A171A] focus:outline-none dark:border-[#332F33] dark:bg-[#262326] dark:text-[#F9FAFB] dark:placeholder:text-[#9CA3AF] dark:focus:border-[#D9F93E]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Clear SKU search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#4B5563] hover:text-[#1A171A] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </search>

              <div className="hidden xl:flex items-center gap-1" role="group" aria-label="Quick brand filter">
                {BRANDS.map((brand) => {
                  const active = brandFilter === brand;
                  const hue = BRAND_HUES[brand];
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => onBrandFilterChange(active ? 'All' : brand)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-snug font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#D9F93E] text-[#1A171A] border-[#D9F93E] font-bold'
                          : 'bg-white text-[#1A171A] border-[#E5E7EB] hover:bg-[#F3F4F6] dark:bg-[#262326] dark:text-[#F9FAFB] dark:border-[#332F33] dark:hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: `hsl(${hue} 76% 46%)` }}
                        aria-hidden="true"
                      />
                      <span>{brand}</span>
                    </button>
                  );
                })}
              </div>

              {hasFilter && (
                <span className="rounded-full bg-[#D9F93E] px-2.5 py-0.5 font-tabular text-xs leading-snug font-bold text-[#1A171A]">
                  {matchingCount} match{matchingCount === 1 ? '' : 'es'}
                  {matchingMoveFirstId ? ` · MOVE FIRST: ${matchingMoveFirstId}` : ''}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
