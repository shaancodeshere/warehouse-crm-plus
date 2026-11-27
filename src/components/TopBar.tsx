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
  onOpenMobileMenu: () => void;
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
    subtitle: 'Obsidian dock staging, FIFO outbound dispatch & weekly schedule board',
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
  onOpenMobileMenu,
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
  onExportJson,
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
  const isDarkLogistics = activePage === 'inbound_outbound';

  const displayedAccessCode = actualUser.accessCode ?? '----';
  const pageMeta = PAGE_TITLES[activePage];

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
        isDarkLogistics
          ? 'border-white/10 bg-[#1A171A]/95 text-[#F9FAFB]'
          : 'border-[#E5E7EB] bg-white/90 text-[#1A171A]'
      }`}
    >
      {/* Acting-As Easy Switch Banner */}
      {impersonatedStaff && (
        <div className="bg-[#1A171A] text-white px-3 py-2 sm:px-5 border-b border-white/10">
          <div className="mx-auto max-w-[1600px] flex flex-wrap items-center justify-between gap-2 text-xs">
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
              className="rounded-full bg-[#D9F93E] px-3.5 py-1 text-xs font-bold text-[#1A171A] hover:brightness-95 cursor-pointer shrink-0"
            >
              Exit Switch
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px] px-3 py-2.5 sm:px-5 space-y-2">
        {/* Row 1: Page Context + Live Presence/Access Code + Easy Switch + Contextual Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className={`lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                isDarkLogistics
                  ? 'border-white/15 bg-[#262326] text-white hover:bg-white/10'
                  : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#1A171A] hover:bg-slate-200'
              }`}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
                  {pageMeta.title}
                </h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-tabular text-[10px] font-bold ${
                    isDarkLogistics
                      ? 'bg-[#E879F9]/20 text-[#F0ABFC] border border-[#E879F9]/40'
                      : 'bg-[#D9F93E] text-[#1A171A]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full animate-pulse ${
                      isDarkLogistics ? 'bg-[#E879F9]' : 'bg-[#1A171A]'
                    }`}
                  />
                  LIVE SYNC
                </span>
              </div>
              <p
                className={`text-[11px] truncate ${
                  isDarkLogistics ? 'text-slate-400' : 'text-[#4B5563]'
                }`}
              >
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* User Presence + 4-digit Access Code Pill */}
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                isDarkLogistics
                  ? 'border-white/15 bg-[#262326] text-slate-200'
                  : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#1A171A]'
              }`}
              title="Your live presence and 4-digit Access Code for Easy Account Switch"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="hidden md:inline font-medium truncate max-w-[110px]">
                {actualUser.name}
              </span>
              <span className="text-slate-400 hidden md:inline">·</span>
              <KeyRound className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="font-tabular font-bold tracking-wider">
                {displayedAccessCode}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenEasySwitch}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                isDarkLogistics
                  ? 'border-[#E879F9]/50 bg-[#E879F9]/15 text-[#F0ABFC] hover:bg-[#E879F9]/25'
                  : 'border-[#E5E7EB] bg-white text-[#1A171A] hover:bg-[#F3F4F6]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Easy Switch</span>
            </button>

            {canModifyFloor && activePage === 'floor_map' && (
              <button
                type="button"
                onClick={onAddStackClick}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  isAddingOrMoving
                    ? 'bg-[#1A171A] text-[#D9F93E] ring-2 ring-[#D9F93E]'
                    : 'bg-[#D9F93E] text-[#1A171A] hover:brightness-95 shadow-xs'
                }`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>+ Add Stack</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportJson}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                isDarkLogistics
                  ? 'border-white/15 bg-[#262326] text-slate-200 hover:bg-white/10'
                  : 'border-[#E5E7EB] bg-white text-[#1A171A] hover:bg-[#F3F4F6]'
              }`}
              title="Download JSON inventory backup"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Export JSON</span>
            </button>

            {canResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isDarkLogistics
                    ? 'border-white/15 bg-[#262326] text-slate-300 hover:bg-white/10'
                    : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563] hover:bg-slate-200'
                }`}
                title="Reset Firestore to 29 demo stacks (2,009 cases)"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline">Reset Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: 3 Live Sync Counters + Quick Search (on Floor Map) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t pt-2 ${
            isDarkLogistics ? 'border-white/10' : 'border-[#E5E7EB]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
                isDarkLogistics
                  ? 'border-white/10 bg-[#262326] text-slate-300'
                  : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 opacity-70 shrink-0" aria-hidden="true" />
              <span>Last Updated:</span>
              <span
                className={`font-tabular font-bold ${
                  isDarkLogistics ? 'text-white' : 'text-[#1A171A]'
                }`}
              >
                {formatLiveTimestamp(lastUpdatedAt)}
              </span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
                isDarkLogistics
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold transition-colors cursor-pointer ${
                  pendingApprovalCount > 0
                    ? 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200'
                    : isDarkLogistics
                      ? 'border-white/15 bg-[#262326] text-slate-300 hover:bg-white/10'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-tabular text-[11px] ${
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
                  pendingApprovalCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : isDarkLogistics
                      ? 'border-white/10 bg-[#262326] text-slate-300'
                      : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]'
                }`}
              >
                <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Changes Awaiting Approval:</span>
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 font-tabular text-[11px] font-bold">
                  {pendingApprovalCount}
                </span>
              </div>
            )}
          </div>

          {activePage === 'floor_map' && (
            <div className="flex flex-wrap items-center gap-2">
              <search className="flex items-center gap-1.5">
                <div className="relative w-52 sm:w-64">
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
                    placeholder="Search SKU, brand, Pile ID..."
                    className="w-full rounded-full border border-[#E5E7EB] bg-white py-1 pl-8 pr-7 text-xs text-[#1A171A] placeholder:text-slate-400 focus:border-[#1A171A] focus:outline-none"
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
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1A171A] text-[#D9F93E] border-[#1A171A]'
                          : 'bg-white text-[#1A171A] border-[#E5E7EB] hover:bg-[#F3F4F6]'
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
                <span className="rounded-full bg-[#D9F93E] px-2.5 py-0.5 font-tabular text-[11px] font-bold text-[#1A171A]">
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
