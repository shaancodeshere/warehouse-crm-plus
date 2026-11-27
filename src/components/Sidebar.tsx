'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Layers,
  LogOut,
  Map,
  PackageX,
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
  activePage: NavPageId;
  floorViewMode: FloorMapViewMode;
  inboundOutboundTab: InboundOutboundTab;
  onSelectPage: (page: NavPageId) => void;
  onSelectFloorView: (mode: FloorMapViewMode) => void;
  onSelectInboundTab: (tab: InboundOutboundTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  effectiveRole: UserRole;
  actualUser: UserProfile;
  impersonatedStaff: UserProfile | null;
  pendingApprovalCount: number;
  floorCoveragePct: number;
  onSignOut: () => void;
  onOpenRegisterStaff: () => void;
}

export function Sidebar({
  activePage,
  floorViewMode,
  inboundOutboundTab,
  onSelectPage,
  onSelectFloorView,
  onSelectInboundTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  effectiveRole,
  actualUser,
  impersonatedStaff,
  pendingApprovalCount,
  floorCoveragePct,
  onSignOut,
  onOpenRegisterStaff,
}: SidebarProps) {
  const mobileDialogRef = useRef<HTMLDialogElement | null>(null);
  const [expandedMenu, setExpandedMenu] = useState<'floor_map' | 'inbound_outbound' | null>(
    'inbound_outbound'
  );

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  const showExecutiveDashboard = effectiveRole !== 'floor_manager';
  const showDamagedPieces = effectiveRole !== 'billing_manager';
  const displayedUser = impersonatedStaff ?? actualUser;
  const canRegisterStaff =
    actualUser.role === 'senior_manager' && !impersonatedStaff;

  const renderNavContent = (isMobileDrawer: boolean) => {
    const isRail = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#1A171A] text-slate-100">
        <div>
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-3.5">
            {!isRail && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D9F93E] text-[#1A171A] font-display text-xs font-bold">
                  W+
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold text-white tracking-tight">
                    WarehouseCRM+
                  </div>
                  <div className="font-tabular text-[10px] text-slate-400">
                    Digital Twin · v1.0
                  </div>
                </div>
              </div>
            )}

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                autoFocus
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={`rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer ${
                  isRail ? 'mx-auto' : ''
                }`}
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {/* 4 Menu Items + Expandable Sub-Items */}
          <nav aria-label="Primary Warehouse Navigation" className="p-2.5 space-y-1">
            {/* 1. Dashboard (Executive Bird's-Eye View) */}
            {showExecutiveDashboard && (
              <button
                type="button"
                onClick={() => {
                  onSelectPage('dashboard');
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isRail ? 'Dashboard (Executive Overview)' : undefined}
                aria-current={activePage === 'dashboard' ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activePage === 'dashboard'
                    ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                } ${isRail ? 'justify-center px-2' : 'justify-between'}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!isRail && (
                    <span className="truncate font-display">
                      Dashboard
                      {effectiveRole === 'billing_manager' ? ' (Financials)' : ''}
                    </span>
                  )}
                </span>
                {!isRail &&
                  effectiveRole === 'senior_manager' &&
                  pendingApprovalCount > 0 && (
                    <span className="rounded-full bg-[#1A171A] px-1.5 py-0.5 font-tabular text-[10px] font-bold text-[#D9F93E]">
                      {pendingApprovalCount}
                    </span>
                  )}
              </button>
            )}

            {/* 2. Floor Map (Live Operations) with sub-items */}
            <div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectPage('floor_map');
                    setExpandedMenu('floor_map');
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  title={isRail ? 'Floor Map (Live Operations)' : undefined}
                  aria-current={activePage === 'floor_map' ? 'page' : undefined}
                  className={`flex-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activePage === 'floor_map'
                      ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  } ${isRail ? 'justify-center px-2' : 'justify-between'}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isRail && (
                      <span className="truncate font-display">Floor Map</span>
                    )}
                  </span>
                </button>
                {!isRail && (
                  <button
                    type="button"
                    aria-label="Toggle Floor Map views"
                    onClick={() =>
                      setExpandedMenu((m) =>
                        m === 'floor_map' ? null : 'floor_map'
                      )
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        expandedMenu === 'floor_map' ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              {!isRail &&
                (expandedMenu === 'floor_map' || activePage === 'floor_map') && (
                  <div className="mt-1 ml-4 border-l border-white/15 pl-2.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPage('floor_map');
                        onSelectFloorView('top');
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                        activePage === 'floor_map' && floorViewMode === 'top'
                          ? 'bg-white/15 text-[#D9F93E] font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Warehouse className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Top View (Blueprint)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPage('floor_map');
                        onSelectFloorView('side');
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                        activePage === 'floor_map' && floorViewMode === 'side'
                          ? 'bg-white/15 text-[#D9F93E] font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Side View (Rack Elevation)</span>
                    </button>
                  </div>
                )}
            </div>

            {/* 3. Inbound & Outbound with expandable sub-items */}
            <div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectPage('inbound_outbound');
                    setExpandedMenu('inbound_outbound');
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  title={isRail ? 'Inbound & Outbound Logistics' : undefined}
                  aria-current={
                    activePage === 'inbound_outbound' ? 'page' : undefined
                  }
                  className={`flex-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activePage === 'inbound_outbound'
                      ? 'bg-[#E879F9] text-[#1A171A] font-bold shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  } ${isRail ? 'justify-center px-2' : 'justify-between'}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isRail && (
                      <span className="truncate font-display">
                        Inbound &amp; Outbound
                      </span>
                    )}
                  </span>
                </button>
                {!isRail && (
                  <button
                    type="button"
                    aria-label="Toggle Inbound & Outbound sub-items"
                    onClick={() =>
                      setExpandedMenu((m) =>
                        m === 'inbound_outbound' ? null : 'inbound_outbound'
                      )
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        expandedMenu === 'inbound_outbound' ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              {!isRail &&
                (expandedMenu === 'inbound_outbound' ||
                  activePage === 'inbound_outbound') && (
                  <div className="mt-1 ml-4 border-l border-white/15 pl-2.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPage('inbound_outbound');
                        onSelectInboundTab('dock');
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                        activePage === 'inbound_outbound' &&
                        inboundOutboundTab === 'dock'
                          ? 'bg-white/15 text-[#F0ABFC] font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dock Split-View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPage('inbound_outbound');
                        onSelectInboundTab('schedule');
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                        activePage === 'inbound_outbound' &&
                        inboundOutboundTab === 'schedule'
                          ? 'bg-white/15 text-[#F0ABFC] font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Weekly Schedule Board</span>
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
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isRail ? 'Damaged Pieces Quarantine' : undefined}
                aria-current={activePage === 'damaged_pieces' ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activePage === 'damaged_pieces'
                    ? 'bg-[#D9F93E] text-[#1A171A] font-bold shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                } ${isRail ? 'justify-center px-2' : ''}`}
              >
                <PackageX className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!isRail && (
                  <span className="truncate font-display">Damaged Pieces</span>
                )}
              </button>
            )}
          </nav>

          {/* Segmented Floor Capacity Micro Bar (Ref6 / Ref10) */}
          {!isRail && (
            <div className="mx-3 mt-3 rounded-xl border border-white/10 bg-white/5 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Floor Load</span>
                <span className="font-tabular font-bold text-white">
                  {floorCoveragePct.toFixed(1)}%
                </span>
              </div>
              <SegmentedProgressBar
                percent={floorCoveragePct}
                segments={14}
                tone="threshold"
                size="sm"
                darkTrack
                label={`Floor space utilization ${floorCoveragePct.toFixed(1)}%`}
              />
              <div className="text-[10px] text-slate-400 font-tabular">
                561 sq ft Stockable Blueprint
              </div>
            </div>
          )}
        </div>

        {/* Footer: User Card + Register Staff + Sign Out */}
        <div className="border-t border-white/10 p-2.5 space-y-2">
          {!isRail && (
            <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate font-display font-bold text-white">
                  {displayedUser.name}
                </span>
                <span
                  className="h-2 w-2 rounded-full bg-emerald-400 shrink-0"
                  title="Online"
                />
              </div>
              <div className="mt-0.5 text-[10px] font-semibold text-[#D9F93E]">
                {ROLE_LABELS[effectiveRole]}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-slate-400">
                {displayedUser.email}
              </div>
            </div>
          )}

          {canRegisterStaff && (
            <button
              type="button"
              onClick={() => {
                onOpenRegisterStaff();
                if (isMobileDrawer) onCloseMobile();
              }}
              title={isRail ? 'Register New Staff' : undefined}
              className={`w-full flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer ${
                isRail ? 'justify-center px-2' : ''
              }`}
            >
              <UserPlus className="h-4 w-4 shrink-0 text-[#D9F93E]" aria-hidden="true" />
              {!isRail && <span>Register New Staff</span>}
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            title={isRail ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-rose-950/60 hover:text-rose-200 hover:border-rose-900 cursor-pointer ${
              isRail ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isRail && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        aria-label="Primary Sidebar"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh border-r border-white/10 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      <dialog
        ref={mobileDialogRef}
        aria-label="Mobile Navigation Drawer"
        onClose={onCloseMobile}
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) {
            onCloseMobile();
          }
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[82dvw] bg-transparent p-0 border-0 backdrop:bg-slate-950/60 lg:hidden"
      >
        {renderNavContent(true)}
      </dialog>
    </>
  );
}
