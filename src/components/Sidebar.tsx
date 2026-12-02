'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  ChevronDown,
  Columns2,
  Layers,
  LogOut,
  Map,
  Moon,
  PackageX,
  Sun,
  UserPlus,
  Warehouse,
  X,
} from 'lucide-react';
import { SegmentedProgressBar } from '@/components/SegmentedProgressBar';
import {
  ROLE_LABELS,
  type FloorMapViewMode,
  type InboundOutboundTab,
  type NavPageId,
  type UserProfile,
  type UserRole,
} from '@/lib/types';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activePage: NavPageId;
  floorViewMode: FloorMapViewMode;
  inboundOutboundTab: InboundOutboundTab;
  onSelectPage: (page: NavPageId) => void;
  onSelectFloorView: (mode: FloorMapViewMode) => void;
  onSelectInboundTab: (tab: InboundOutboundTab) => void;
  effectiveRole: UserRole;
  actualUser: UserProfile;
  impersonatedStaff: UserProfile | null;
  pendingApprovalCount: number;
  floorCoveragePct: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => void;
  onOpenRegisterStaff: () => void;
}

export function Sidebar({
  open,
  onClose,
  activePage,
  floorViewMode,
  inboundOutboundTab,
  onSelectPage,
  onSelectFloorView,
  onSelectInboundTab,
  effectiveRole,
  actualUser,
  impersonatedStaff,
  pendingApprovalCount,
  floorCoveragePct,
  theme,
  onToggleTheme,
  onSignOut,
  onOpenRegisterStaff,
}: SidebarProps) {
  const [expandedMenu, setExpandedMenu] = useState<'floor_map' | 'inbound_outbound' | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const showExecutiveDashboard = effectiveRole !== 'floor_manager';
  const showDamagedPieces = effectiveRole !== 'billing_manager';
  const displayedUser = impersonatedStaff ?? actualUser;
  const canRegisterStaff =
    actualUser.role === 'senior_manager' && !impersonatedStaff;
  const isDark = theme === 'dark';

  return (
    <>
      {/* Transparent Click-Outside Layer (no page dimming) */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[55] bg-transparent"
      />

      {/* Floating Padded Frosted Glass Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Primary Warehouse Navigation Drawer"
        className={`fixed left-3 top-3 bottom-3 z-[60] w-[235px] sm:w-[248px] max-w-[calc(100vw-24px)] rounded-[28px] overflow-hidden flex flex-col justify-between p-3 backdrop-blur-xl backdrop-saturate-150 transition-all text-[#1A171A] dark:text-gray-100 ${
          isDark
            ? 'dark:bg-[#141318]/92 bg-[#141318]/92 border dark:border-white/15 border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.16)]'
            : 'bg-slate-900/12 border border-slate-900/15 shadow-[0_24px_60px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.75)]'
        }`}
      >
        <div className="flex-1 overflow-y-auto panel-scroll -mx-1 px-1">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 border-b border-black/10 dark:border-white/15 pb-2.5 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D9F93E] text-[#1A171A] font-display text-xs font-bold shadow-xs">
                W+
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-[13px] font-bold text-[#1A171A] dark:text-gray-100 tracking-tight">
                  WarehouseCRM+
                </div>
                <div className="font-tabular text-[11px] leading-tight text-[#4B5563] dark:text-gray-300">
                  Digital Twin · v1.0
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              autoFocus
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl glass-pill text-[#1A171A] hover:bg-white/75 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 4 Menu Items + Expandable Sub-Items */}
          <nav aria-label="Primary Warehouse Navigation" className="space-y-1.5">
            {/* 1. Dashboard */}
            {showExecutiveDashboard && (
              <button
                type="button"
                onClick={() => {
                  onSelectPage('dashboard');
                  onClose();
                }}
                aria-current={activePage === 'dashboard' ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 rounded-2xl py-2 px-3 text-[13px] font-semibold transition-all cursor-pointer ${
                  activePage === 'dashboard'
                    ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-xs'
                    : 'glass-pill text-[#1A171A] hover:bg-white/70 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate font-display">
                    Dashboard
                    {effectiveRole === 'billing_manager' ? ' (Financials)' : ''}
                  </span>
                </span>
                {effectiveRole === 'senior_manager' && pendingApprovalCount > 0 && (
                  <span className="rounded-full bg-[#1A171A] px-2 py-0.5 font-tabular text-[11px] leading-tight font-bold text-[#D9F93E]">
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            )}

            {/* 2. Floor Map with sub-items */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectPage('floor_map');
                    setExpandedMenu('floor_map');
                    onClose();
                  }}
                  aria-current={activePage === 'floor_map' ? 'page' : undefined}
                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 rounded-2xl py-2 px-3 text-[13px] font-semibold transition-all cursor-pointer ${
                    activePage === 'floor_map'
                      ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-xs'
                      : 'glass-pill text-[#1A171A] hover:bg-white/70 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate font-display">Floor Map</span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Toggle Floor Map views"
                  onClick={() =>
                    setExpandedMenu((m) =>
                      m === 'floor_map' ? null : 'floor_map'
                    )
                  }
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl glass-pill text-[#4B5563] hover:text-[#1A171A] dark:text-gray-200 dark:hover:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10 transition-colors cursor-pointer"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      expandedMenu === 'floor_map' ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {(expandedMenu === 'floor_map' || activePage === 'floor_map') && (
                <div className="mt-1 ml-2.5 border-l border-white/30 dark:border-white/15 pl-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPage('floor_map');
                      onSelectFloorView('top');
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2 rounded-2xl py-1.5 px-2.5 text-xs leading-snug font-medium cursor-pointer transition-colors ${
                      activePage === 'floor_map' && floorViewMode === 'top'
                        ? 'bg-[#1A171A] text-[#D9F93E] font-semibold'
                        : 'text-[#4B5563] hover:text-[#1A171A] hover:bg-white/45 dark:text-gray-300 dark:hover:text-gray-100 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    <Warehouse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Top View (Blueprint)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPage('floor_map');
                      onSelectFloorView('side');
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2 rounded-2xl py-1.5 px-2.5 text-xs leading-snug font-medium cursor-pointer transition-colors ${
                      activePage === 'floor_map' && floorViewMode === 'side'
                        ? 'bg-[#1A171A] text-[#D9F93E] font-semibold'
                        : 'text-[#4B5563] hover:text-[#1A171A] hover:bg-white/45 dark:text-gray-300 dark:hover:text-gray-100 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Side View (Rack Elevation)</span>
                  </button>
                </div>
              )}
            </div>

            {/* 3. Inbound & Outbound with sub-items */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectPage('inbound_outbound');
                    setExpandedMenu('inbound_outbound');
                    onClose();
                  }}
                  aria-current={
                    activePage === 'inbound_outbound' ? 'page' : undefined
                  }
                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 rounded-2xl py-2 px-3 text-[13px] font-semibold transition-all cursor-pointer ${
                    activePage === 'inbound_outbound'
                      ? 'bg-[#E879F9] text-[#1A171A] font-bold shadow-xs'
                      : 'glass-pill text-[#1A171A] hover:bg-white/70 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate font-display">
                      Inbound &amp; Outbound
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Toggle Inbound & Outbound sub-items"
                  onClick={() =>
                    setExpandedMenu((m) =>
                      m === 'inbound_outbound' ? null : 'inbound_outbound'
                    )
                  }
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl glass-pill text-[#4B5563] hover:text-[#1A171A] dark:text-gray-200 dark:hover:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10 transition-colors cursor-pointer"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      expandedMenu === 'inbound_outbound' ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {(expandedMenu === 'inbound_outbound' ||
                activePage === 'inbound_outbound') && (
                <div className="mt-1 ml-2.5 border-l border-white/30 dark:border-white/15 pl-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPage('inbound_outbound');
                      onSelectInboundTab('dock');
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2 rounded-2xl py-1.5 px-2.5 text-xs leading-snug font-medium cursor-pointer transition-colors ${
                      activePage === 'inbound_outbound' &&
                      inboundOutboundTab === 'dock'
                        ? 'bg-[#1A171A] text-[#F0ABFC] font-semibold'
                        : 'text-[#4B5563] hover:text-[#1A171A] hover:bg-white/45 dark:text-gray-300 dark:hover:text-gray-100 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Dock Split-View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPage('inbound_outbound');
                      onSelectInboundTab('schedule');
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2 rounded-2xl py-1.5 px-2.5 text-xs leading-snug font-medium cursor-pointer transition-colors ${
                      activePage === 'inbound_outbound' &&
                      inboundOutboundTab === 'schedule'
                        ? 'bg-[#1A171A] text-[#F0ABFC] font-semibold'
                        : 'text-[#4B5563] hover:text-[#1A171A] hover:bg-white/45 dark:text-gray-300 dark:hover:text-gray-100 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Weekly Schedule Board</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Damaged Pieces */}
            {showDamagedPieces && (
              <button
                type="button"
                onClick={() => {
                  onSelectPage('damaged_pieces');
                  onClose();
                }}
                aria-current={activePage === 'damaged_pieces' ? 'page' : undefined}
                className={`w-full flex items-center gap-2 rounded-2xl py-2 px-3 text-[13px] font-semibold transition-all cursor-pointer ${
                  activePage === 'damaged_pieces'
                    ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-xs'
                    : 'glass-pill text-[#1A171A] hover:bg-white/70 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10'
                }`}
              >
                <PackageX className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate font-display">Damaged Pieces</span>
              </button>
            )}
          </nav>

          {/* Segmented Floor Capacity Micro Bar */}
          <div className="mt-2.5 mb-1.5 rounded-2xl glass-pill bg-white/45 border border-white/60 dark:bg-white/[0.07] dark:border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs leading-snug">
              <span className="text-[#4B5563] dark:text-gray-300 font-medium">
                Floor Load
              </span>
              <span className="font-tabular font-bold text-[#1A171A] dark:text-gray-100">
                {floorCoveragePct.toFixed(1)}%
              </span>
            </div>
            <SegmentedProgressBar
              percent={floorCoveragePct}
              segments={14}
              tone="threshold"
              size="sm"
              darkTrack={isDark}
              label={`Floor space utilization ${floorCoveragePct.toFixed(1)}%`}
            />
            <div className="text-[11px] leading-tight text-[#4B5563] dark:text-gray-300 font-tabular">
              561 sq ft Stockable Blueprint
            </div>
          </div>
        </div>

        {/* Footer: Compact User Pill + Register Staff Icon Button + Light/Dark Switch + Sign Out */}
        <div className="border-t border-black/10 dark:border-white/15 pt-2.5 mt-1.5 space-y-1.5">
          <div className="flex items-center gap-1.5 w-full">
            <div
              title={`${ROLE_LABELS[effectiveRole]} · ${displayedUser.email}`}
              className="w-[70%] flex-1 min-w-0 flex items-center justify-between gap-2 rounded-2xl glass-pill bg-white/45 border border-white/60 dark:bg-white/[0.07] dark:border-white/10 py-2 px-3 text-[13px]"
            >
              <span className="truncate font-display font-bold text-[#1A171A] dark:text-gray-100">
                {displayedUser.name}
              </span>
              <span
                className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0"
                title="Online"
              />
            </div>

            {canRegisterStaff && (
              <button
                type="button"
                title="Register New Staff"
                aria-label="Register New Staff"
                onClick={() => {
                  onOpenRegisterStaff();
                  onClose();
                }}
                className="w-[30%] shrink-0 inline-flex items-center justify-center rounded-2xl glass-pill bg-white/45 border border-white/60 hover:bg-white/70 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border-white/10 py-2 px-3 text-[13px] text-[#1A171A] dark:text-gray-100 transition-colors cursor-pointer"
              >
                <UserPlus
                  className="h-4 w-4 text-[#1A171A] dark:text-[#D9F93E]"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {/* Physical Accessible Light / Dark Mode Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label="Dark Mode"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between rounded-2xl glass-pill py-2 px-3 text-[13px] font-semibold text-[#1A171A] hover:bg-white/70 dark:text-gray-100 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] dark:border dark:border-white/10 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {isDark ? (
                <Moon className="h-4 w-4 shrink-0 text-[#D9F93E]" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              )}
              <span className="font-display">Dark Mode</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="text-xs leading-tight font-display font-bold tracking-wide text-[#4B5563] dark:text-gray-300">
                {isDark ? 'ON' : 'OFF'}
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  isDark ? 'bg-[#D9F93E]' : 'bg-slate-300 dark:bg-[#332F33]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full shadow-xs transition-transform ${
                    isDark ? 'translate-x-4.5 bg-[#1A171A]' : 'translate-x-0.5 bg-white'
                  }`}
                />
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-600 dark:bg-red-500/20 dark:border-red-500/40 dark:text-red-200 hover:bg-red-500/25 hover:border-red-500/45 hover:text-red-700 dark:hover:bg-red-500/35 dark:hover:border-red-400/55 dark:hover:text-red-100 py-2 px-3 text-[13px] font-semibold transition-colors duration-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
