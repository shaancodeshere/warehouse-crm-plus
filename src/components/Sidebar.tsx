'use client';

import { useEffect, useRef } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  PackageX,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ROLE_LABELS,
  type NavPageId,
  type UserProfile,
  type UserRole,
} from '@/lib/types';

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  effectiveRole: UserRole;
  actualUser: UserProfile;
  impersonatedStaff: UserProfile | null;
  pendingApprovalCount: number;
  onSignOut: () => void;
  onOpenRegisterStaff: () => void;
}

interface NavItem {
  id: NavPageId;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function Sidebar({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  effectiveRole,
  actualUser,
  impersonatedStaff,
  pendingApprovalCount,
  onSignOut,
  onOpenRegisterStaff,
}: SidebarProps) {
  const mobileDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  // Billing Manager sees ONLY Dashboard & Inbound/Outbound (no Damaged Pieces)
  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge:
        effectiveRole === 'senior_manager' && pendingApprovalCount > 0
          ? pendingApprovalCount
          : undefined,
    },
    {
      id: 'inbound_outbound',
      label: 'Inbound & Outbound',
      icon: ArrowLeftRight,
    },
    ...(effectiveRole !== 'billing_manager'
      ? [
          {
            id: 'damaged_pieces' as const,
            label: 'Damaged Pieces',
            icon: PackageX,
          },
        ]
      : []),
  ];

  const displayedUser = impersonatedStaff ?? actualUser;
  const canRegisterStaff =
    actualUser.role === 'senior_manager' && !impersonatedStaff;

  const renderNavContent = (isMobileDrawer: boolean) => {
    const isRail = !isMobileDrawer && collapsed;
    return (
      <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
        {/* Top Brand + Collapse/Close */}
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-3.5">
            {!isRail && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 font-mono text-xs font-black">
                  WM
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">
                    WarehouseCRM+
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Floor Map v1.0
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
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={`rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer ${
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

          {/* 3 Minimal Pages */}
          <nav aria-label="Main warehouse sections" className="p-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectPage(item.id);
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  title={isRail ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${isRail ? 'justify-center px-2' : 'justify-between'}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isRail && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isRail && item.badge !== undefined && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-950">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer: User Card + Register Staff + Sign Out */}
        <div className="border-t border-slate-800 p-2.5 space-y-2">
          {!isRail && (
            <div className="rounded-xl bg-slate-800/80 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate font-bold text-white">
                  {displayedUser.name}
                </span>
                <span
                  className="h-2 w-2 rounded-full bg-emerald-400 shrink-0"
                  title="Online"
                />
              </div>
              <div className="mt-0.5 text-[10px] font-semibold text-emerald-300">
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
              className={`w-full flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer ${
                isRail ? 'justify-center px-2' : ''
              }`}
            >
              <UserPlus className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              {!isRail && <span>Register New Staff</span>}
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            title={isRail ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-rose-950/60 hover:text-rose-200 hover:border-rose-900 cursor-pointer ${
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
      {/* Desktop Collapsible Rail */}
      <aside
        aria-label="Primary Sidebar"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh border-r border-slate-800 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Native Modal Slide-Over Navigation Drawer */}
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
