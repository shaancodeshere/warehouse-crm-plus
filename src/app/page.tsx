'use client';

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Boxes,
  Filter,
  Layers,
  LayoutGrid,
  MapPin,
} from 'lucide-react';
import { AddStackPanel } from '@/components/AddStackPanel';
import { ApprovalQueuePanel } from '@/components/ApprovalQueuePanel';
import { AuthScreen } from '@/components/AuthScreen';
import { DamagedPiecesPage } from '@/components/DamagedPiecesPage';
import { DashboardPage } from '@/components/DashboardPage';
import {
  EasySwitchModals,
  RegisterStaffModal,
} from '@/components/EasySwitchModals';
import { FloorMapSideView } from '@/components/FloorMapSideView';
import { InboundOutboundPage } from '@/components/InboundOutboundPage';
import { InventoryLedger } from '@/components/InventoryLedger';
import { RoleInsightsBar } from '@/components/RoleInsightsBar';
import { Sidebar } from '@/components/Sidebar';
import { StackInspectorPanel } from '@/components/StackInspectorPanel';
import { TopBar } from '@/components/TopBar';
import { WarehouseFloorSvg } from '@/components/WarehouseFloorSvg';
import {
  BRANDS,
  getEffectiveStackGrid,
  getStackFootprint,
  SKU_CATALOGUE,
  SKU_MAP,
} from '@/lib/catalogue';
import { addDaysPlainDate, getTodayPlainDate } from '@/lib/dates';
import {
  STOCKABLE_ZONES,
  suggestOpenSpot,
  TOTAL_STOCKABLE_SQ_FT,
  validateStackPlacement,
} from '@/lib/facility';
import {
  computeFloorSummary,
  computeStacksFifo,
  getNextPileId,
} from '@/lib/fifo';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import {
  approveApprovalRequest,
  ensureFirestoreSeeded,
  formatActorAttribution,
  generateAccessCode,
  getUserProfile,
  logDamagedPieces,
  logEasySwitchEvent,
  logOutboundDelivery,
  logReceivedLoad,
  rejectApprovalRequest,
  resetFirestoreToDemoStacks,
  subscribeToWarehouseCollections,
  submitAddStack,
  submitDeleteStack,
  submitDispatchStack,
  submitMoveStack,
  submitResizeStack,
  updateUserPresence,
} from '@/lib/firestore-service';
import type {
  ActorContext,
  ApprovalRequest,
  AuditLogEntry,
  BrandName,
  DamagedPieceRecord,
  DamageReason,
  FloorMapViewMode,
  GhostPlacement,
  InboundOutboundTab,
  LoadLineItem,
  NavPageId,
  OutboundDelivery,
  ReceivedLoad,
  ResizePreview,
  StackComputed,
  UserProfile,
  UserRole,
  WarehouseStack,
  ZoneDef,
} from '@/lib/types';

function suggestGridForTotalCases(totalCases: number): {
  casesAcross: number;
  casesDeep: number;
  layers: number;
} {
  if (totalCases <= 0) return { casesAcross: 3, casesDeep: 2, layers: 1 };
  const presets: [number, number][] = [
    [3, 4],
    [4, 3],
    [3, 3],
    [4, 2],
    [3, 2],
    [2, 2],
  ];
  for (const [across, deep] of presets) {
    const perLayer = across * deep;
    const layers = Math.ceil(totalCases / perLayer);
    if (layers >= 4 && layers <= 10) {
      return { casesAcross: across, casesDeep: deep, layers };
    }
  }
  const perLayer = 12;
  return {
    casesAcross: 3,
    casesDeep: 4,
    layers: Math.max(1, Math.min(15, Math.ceil(totalCases / perLayer))),
  };
}

export default function WarehousePlatformPage() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);

  // Easy Switch state (Senior Manager only)
  const [impersonatedStaff, setImpersonatedStaff] = useState<UserProfile | null>(
    null
  );
  const [easySwitchStep, setEasySwitchStep] = useState<
    'closed' | 'select_staff' | 'verify_code'
  >('closed');
  const [registerStaffOpen, setRegisterStaffOpen] = useState(false);

  // Navigation & Sidebar
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [floorViewMode, setFloorViewMode] = useState<FloorMapViewMode>('top');
  const [inboundOutboundTab, setInboundOutboundTab] =
    useState<InboundOutboundTab>('dock');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Firestore Data
  const [stacks, setStacks] = useState<WarehouseStack[]>([]);
  const [loads, setLoads] = useState<ReceivedLoad[]>([]);
  const [deliveries, setDeliveries] = useState<OutboundDelivery[]>([]);
  const [damagedRecords, setDamagedRecords] = useState<DamagedPieceRecord[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<ApprovalRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);

  const [syncError, setSyncError] = useState<string | null>(null);
  const [seedingStatus, setSeedingStatus] = useState<string | null>(null);

  // Dashboard & Floor Map interactive states
  const [selectedStackId, setSelectedStackId] = useState<string | null>(null);
  const [sideHoverStackId, setSideHoverStackId] = useState<string | null>(null);
  const [highlightedStackId, setHighlightedStackId] = useState<string | null>(null);
  const [ghost, setGhost] = useState<GhostPlacement | null>(null);
  const [resizeDraft, setResizeDraft] = useState<{
    stackId: string;
    casesAcross: number;
    casesDeep: number;
    layers: number;
  } | null>(null);
  const [showApprovalDrawer, setShowApprovalDrawer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState<BrandName | 'All'>('All');
  const [zoneFilter, setZoneFilter] = useState<ZoneDef['id'] | 'All'>('All');
  const [skuPrices, setSkuPrices] = useState<Record<string, number>>(() => {
    const defaults: Record<string, number> = {};
    for (const s of SKU_CATALOGUE) defaults[s.sku] = s.unitPriceINR;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('warehouse-sku-prices-inr-v1');
        if (raw) {
          return { ...defaults, ...(JSON.parse(raw) as Record<string, number>) };
        }
      } catch {
        // Ignore malformed localStorage cache
      }
    }
    return defaults;
  });

  const handleUpdateSkuPrice = (sku: string, priceINR: number) => {
    setSkuPrices((prev) => {
      const next = { ...prev, [sku]: priceINR };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            'warehouse-sku-prices-inr-v1',
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  };

  // Firebase Auth listener + initial presence + 4-digit access code
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth } = getFirebaseServices();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setAuthUser(fbUser);
      setImpersonatedStaff(null);
      if (!fbUser) {
        setUserProfile(null);
        setNeedsProfileSetup(false);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await getUserProfile(fbUser.uid);
        if (profile) {
          const code = profile.accessCode || generateAccessCode();
          const updated: UserProfile = {
            ...profile,
            accessCode: code,
            isOnline: true,
            lastSeen: new Date().toISOString(),
          };
          await updateUserPresence(fbUser.uid, true, code);
          setUserProfile(updated);
          setNeedsProfileSetup(false);
        } else {
          setUserProfile(null);
          setNeedsProfileSetup(true);
        }
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'Failed to load user profile'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Presence heartbeat while logged in + offline mark on unload
  useEffect(() => {
    if (!userProfile) return;
    const uid = userProfile.uid;

    const interval = window.setInterval(() => {
      updateUserPresence(uid, true).catch(() => {});
    }, 30000);

    const markOffline = () => {
      updateUserPresence(uid, false).catch(() => {});
    };

    window.addEventListener('pagehide', markOffline);
    window.addEventListener('beforeunload', markOffline);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', markOffline);
      window.removeEventListener('beforeunload', markOffline);
    };
  }, [userProfile]);

  // Auto-seed Firestore & subscribe to live onSnapshot collections
  useEffect(() => {
    if (!userProfile) return;

    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        setSeedingStatus('Syncing warehouse floor with Firestore...');
        const didSeed = await ensureFirestoreSeeded(userProfile.name);
        if (!active) return;
        setSeedingStatus(
          didSeed
            ? 'Seeded 26 SKUs, 5 Zones, and 29 Demo Stacks (2,009 cases).'
            : null
        );
        if (didSeed) {
          setTimeout(() => {
            if (active) setSeedingStatus(null);
          }, 4000);
        }

        unsubscribe = subscribeToWarehouseCollections({
          onStacks: (nextStacks) => {
            setStacks(nextStacks);
            setSyncError(null);
          },
          onLoads: (nextLoads) => setLoads(nextLoads),
          onOutbound: (nextOut) => setDeliveries(nextOut),
          onDamagedPieces: (nextDmg) => setDamagedRecords(nextDmg),
          onApprovalRequests: (nextReqs) => setApprovalRequests(nextReqs),
          onAuditLogs: (nextLogs) => setAuditLogs(nextLogs),
          onUsers: (nextUsers) => setStaffUsers(nextUsers),
          onError: (err) => setSyncError(err.message),
        });
      } catch (err) {
        if (active) {
          setSeedingStatus(null);
          setSyncError(
            err instanceof Error ? err.message : 'Firestore connection error'
          );
        }
      }
    })();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [userProfile]);

  // Keep local actualUser synced with live users collection (for fresh accessCode/role)
  const actualUser = useMemo(() => {
    if (!userProfile) return null;
    const live = staffUsers.find((u) => u.uid === userProfile.uid);
    return live ? { ...userProfile, ...live } : userProfile;
  }, [userProfile, staffUsers]);

  const effectiveRole: UserRole =
    impersonatedStaff?.role ?? actualUser?.role ?? 'floor_manager';

  const canModifyFloor =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';

  const actorContext: ActorContext | null = useMemo(() => {
    if (!actualUser) return null;
    return {
      profile: actualUser,
      effectiveRole,
      onBehalfOf: impersonatedStaff,
    };
  }, [actualUser, effectiveRole, impersonatedStaff]);

  // Strict 4-tier role page locking:
  // - Floor Manager lands on Floor Map & cannot view Executive Financials Dashboard
  // - Billing Manager cannot view Damaged Pieces quarantine page
  const resolvedPage: NavPageId =
    effectiveRole === 'floor_manager' && activePage === 'dashboard'
      ? 'floor_map'
      : effectiveRole === 'billing_manager' && activePage === 'damaged_pieces'
      ? 'dashboard'
      : activePage;

  // Billing Manager Isolation: strictly render & sum last Senior Manager-approved snapshots
  const visibleFloorStacks = useMemo(() => {
    if (effectiveRole === 'billing_manager') {
      const approvedOnly: WarehouseStack[] = [];
      for (const s of stacks) {
        if (s.status === 'pending') {
          if (s.approvedSnapshot) {
            approvedOnly.push({
              ...s.approvedSnapshot,
              status: 'approved',
              pendingAction: null,
              approvedSnapshot: s.approvedSnapshot,
              approvedAt: s.approvedAt,
              approvedBy: s.approvedBy,
            });
          }
        } else {
          approvedOnly.push(s);
        }
      }
      return approvedOnly;
    }
    return stacks;
  }, [stacks, effectiveRole]);

  const allComputedStacks = useMemo(() => computeStacksFifo(stacks), [stacks]);

  const computedStacks = useMemo(
    () => computeStacksFifo(visibleFloorStacks),
    [visibleFloorStacks]
  );
  const summary = useMemo(
    () => computeFloorSummary(computedStacks),
    [computedStacks]
  );

  // Filter matching stack IDs across search, brand, and zone filters
  const matchedStackIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && brandFilter === 'All' && zoneFilter === 'All') return null;

    const matched = new Set<string>();
    for (const s of computedStacks) {
      const skuDef = SKU_MAP[s.sku];
      const matchesBrand = brandFilter === 'All' || skuDef?.brand === brandFilter;
      const matchesZone = zoneFilter === 'All' || s.zoneId === zoneFilter;
      const matchesQuery =
        !q ||
        s.sku.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (skuDef?.brand.toLowerCase().includes(q) ?? false);
      if (matchesBrand && matchesZone && matchesQuery) {
        matched.add(s.id);
      }
    }
    return matched;
  }, [computedStacks, searchQuery, brandFilter, zoneFilter]);

  const matchingMoveFirstId = useMemo(() => {
    if (!matchedStackIds) return null;
    const hit = computedStacks.find(
      (s) => matchedStackIds.has(s.id) && s.moveFirst
    );
    return hit?.id ?? null;
  }, [computedStacks, matchedStackIds]);

  const effectiveInspectorStackId =
    selectedStackId ??
    (resolvedPage === 'floor_map' && floorViewMode === 'side'
      ? sideHoverStackId
      : null);

  const selectedStack = useMemo(
    () => computedStacks.find((s) => s.id === effectiveInspectorStackId) ?? null,
    [computedStacks, effectiveInspectorStackId]
  );

  const moveFirstForSelectedSku = useMemo(() => {
    if (!selectedStack) return null;
    return (
      computedStacks.find(
        (s) => s.sku === selectedStack.sku && s.moveFirst
      ) ?? null
    );
  }, [computedStacks, selectedStack]);

  // Ghost validation against real floor stacks (including pending stacks so space isn't double-booked)
  const ghostValidation = useMemo(() => {
    if (!ghost) return null;
    const skuDef = SKU_MAP[ghost.sku];
    if (!skuDef) return null;
    const { widthIn, depthIn } = getStackFootprint(
      skuDef,
      ghost.casesAcross,
      ghost.casesDeep,
      ghost.rotated
    );
    return validateStackPlacement(
      ghost.xIn,
      ghost.yIn,
      widthIn,
      depthIn,
      stacks,
      ghost.editingStackId,
      0
    );
  }, [ghost, stacks]);

  // Real-time resize preview for existing stack in StackInspectorPanel
  const resizePreview: ResizePreview | null = useMemo(() => {
    if (!canModifyFloor || ghost || !selectedStack || !resizeDraft) return null;
    if (resizeDraft.stackId !== selectedStack.id) return null;
    const changed =
      resizeDraft.casesAcross !== selectedStack.casesAcross ||
      resizeDraft.casesDeep !== selectedStack.casesDeep ||
      resizeDraft.layers !== selectedStack.layers;
    if (!changed) return null;

    const skuDef = SKU_MAP[selectedStack.sku];
    const { widthIn, depthIn } = skuDef
      ? getEffectiveStackGrid(
          skuDef,
          resizeDraft.casesAcross,
          resizeDraft.casesDeep,
          selectedStack.rotated
        )
      : { widthIn: selectedStack.widthIn, depthIn: selectedStack.depthIn };

    const validation = validateStackPlacement(
      selectedStack.xIn,
      selectedStack.yIn,
      widthIn,
      depthIn,
      stacks,
      selectedStack.id,
      0
    );

    return {
      stackId: selectedStack.id,
      casesAcross: resizeDraft.casesAcross,
      casesDeep: resizeDraft.casesDeep,
      layers: resizeDraft.layers,
      totalCases:
        resizeDraft.casesAcross * resizeDraft.casesDeep * resizeDraft.layers,
      widthIn,
      depthIn,
      valid: validation.valid,
      zoneId: validation.zoneId,
      reason: validation.reason,
    };
  }, [canModifyFloor, ghost, selectedStack, resizeDraft, stacks]);

  // 3 Live Top-Bar Counters
  const lastUpdatedAt = useMemo(() => {
    let latest: string | null = auditLogs[0]?.timestamp ?? null;
    for (const s of stacks) {
      if (s.updatedAt && (!latest || s.updatedAt > latest)) {
        latest = s.updatedAt;
      }
    }
    if (loads[0]?.receivedAt && (!latest || loads[0].receivedAt > latest)) {
      latest = loads[0].receivedAt;
    }
    return latest;
  }, [auditLogs, stacks, loads]);

  const { lastAuthorisedAt, lastAuthorisedBy } = useMemo(() => {
    const approvedLog = auditLogs.find((l) => l.event_type === 'stack_approved');
    if (approvedLog) {
      return {
        lastAuthorisedAt: approvedLog.timestamp,
        lastAuthorisedBy: approvedLog.actor_name,
      };
    }
    const approvedReq = approvalRequests.find((r) => r.status === 'approved');
    if (approvedReq?.reviewed_at) {
      return {
        lastAuthorisedAt: approvedReq.reviewed_at,
        lastAuthorisedBy: approvedReq.reviewed_by ?? 'Senior Manager',
      };
    }
    let latestApproved: WarehouseStack | null = null;
    for (const s of stacks) {
      if (
        s.approvedAt &&
        (!latestApproved?.approvedAt || s.approvedAt > latestApproved.approvedAt)
      ) {
        latestApproved = s;
      }
    }
    return {
      lastAuthorisedAt: latestApproved?.approvedAt ?? null,
      lastAuthorisedBy: latestApproved?.approvedBy ?? null,
    };
  }, [auditLogs, approvalRequests, stacks]);

  const pendingApprovalCount = useMemo(
    () => approvalRequests.filter((r) => r.status === 'pending').length,
    [approvalRequests]
  );

  // Ghost / Floor Actions
  const handleStartAddStack = (prefill?: {
    sku: string;
    totalCases: number;
    receivedDate: string;
    loadId: string;
    loadLineIndex: number;
  }) => {
    if (!canModifyFloor) return;
    setActivePage('floor_map');
    setFloorViewMode('top');
    setSelectedStackId(null);
    setShowApprovalDrawer(false);
    const chosenSku =
      prefill?.sku ??
      (brandFilter !== 'All'
        ? SKU_CATALOGUE.find((s) => s.brand === brandFilter)?.sku ?? 'AQF-2L'
        : 'AQF-2L');
    const skuDef = SKU_MAP[chosenSku] ?? SKU_CATALOGUE[0];
    const dims = prefill
      ? suggestGridForTotalCases(prefill.totalCases)
      : { casesAcross: 3, casesDeep: 2, layers: 8 };
    const rotated = false;
    const { widthIn, depthIn } = getStackFootprint(
      skuDef,
      dims.casesAcross,
      dims.casesDeep,
      rotated
    );
    const spot = suggestOpenSpot(chosenSku, widthIn, depthIn, stacks);
    const today = getTodayPlainDate();
    const recDate = prefill?.receivedDate ?? today;

    setGhost({
      mode: 'add',
      sku: chosenSku,
      xIn: spot.xIn,
      yIn: spot.yIn,
      casesAcross: dims.casesAcross,
      casesDeep: dims.casesDeep,
      layers: dims.layers,
      totalCasesOverride: prefill?.totalCases ?? null,
      loadId: prefill?.loadId ?? null,
      loadLineIndex: prefill?.loadLineIndex ?? null,
      rotated,
      receivedDate: recDate,
      mfgDate: addDaysPlainDate(recDate, -14),
      expiryDate: addDaysPlainDate(recDate, 166),
      manuallyPositioned: false,
    });
  };

  const handleUpdateGhost = (
    patch: Partial<GhostPlacement>,
    reSuggestIfAuto = false
  ) => {
    setGhost((prev) => {
      if (!prev) return null;
      const clearOverride =
        patch.casesAcross !== undefined ||
        patch.casesDeep !== undefined ||
        patch.layers !== undefined ||
        patch.sku !== undefined;
      const next: GhostPlacement = {
        ...prev,
        ...patch,
        totalCasesOverride: clearOverride ? null : prev.totalCasesOverride,
      };
      if (reSuggestIfAuto) {
        const skuDef = SKU_MAP[next.sku];
        if (skuDef) {
          const { widthIn, depthIn } = getStackFootprint(
            skuDef,
            next.casesAcross,
            next.casesDeep,
            next.rotated
          );
          const spot = suggestOpenSpot(
            next.sku,
            widthIn,
            depthIn,
            stacks,
            next.editingStackId
          );
          next.xIn = spot.xIn;
          next.yIn = spot.yIn;
        }
      }
      return next;
    });
  };

  const handleMoveGhost = (xIn: number, yIn: number) => {
    setGhost((prev) =>
      prev ? { ...prev, xIn, yIn, manuallyPositioned: true } : null
    );
  };

  const handleRotateGhost = () => {
    setGhost((prev) => (prev ? { ...prev, rotated: !prev.rotated } : null));
  };

  const handleResuggestGhost = () => {
    setGhost((prev) => {
      if (!prev) return null;
      const skuDef = SKU_MAP[prev.sku];
      if (!skuDef) return prev;
      const { widthIn, depthIn } = getStackFootprint(
        skuDef,
        prev.casesAcross,
        prev.casesDeep,
        prev.rotated
      );
      const spot = suggestOpenSpot(
        prev.sku,
        widthIn,
        depthIn,
        stacks,
        prev.editingStackId
      );
      return {
        ...prev,
        xIn: spot.xIn,
        yIn: spot.yIn,
        manuallyPositioned: false,
      };
    });
  };

  const handleConfirmGhost = async () => {
    if (!ghost || !ghostValidation?.valid || !actorContext) return;

    try {
      if (ghost.mode === 'add') {
        const nextId = getNextPileId(stacks);
        const maxCap = ghost.casesAcross * ghost.casesDeep * ghost.layers;
        const totalCases =
          ghost.totalCasesOverride &&
          ghost.totalCasesOverride > 0 &&
          ghost.totalCasesOverride <= maxCap
            ? ghost.totalCasesOverride
            : maxCap;

        const newStack: WarehouseStack = {
          id: nextId,
          sku: ghost.sku,
          xIn: ghost.xIn,
          yIn: ghost.yIn,
          casesAcross: ghost.casesAcross,
          casesDeep: ghost.casesDeep,
          layers: ghost.layers,
          totalCases,
          rotated: ghost.rotated,
          receivedDate: ghost.receivedDate,
          mfgDate: ghost.mfgDate,
          expiryDate: ghost.expiryDate,
          loadId: ghost.loadId ?? null,
        };

        const linkedLoad =
          ghost.loadId &&
          ghost.loadLineIndex !== null &&
          ghost.loadLineIndex !== undefined
            ? loads.find((l) => l.id === ghost.loadId)
            : undefined;

        await submitAddStack(
          newStack,
          actorContext,
          linkedLoad &&
            ghost.loadLineIndex !== null &&
            ghost.loadLineIndex !== undefined
            ? { load: linkedLoad, lineIndex: ghost.loadLineIndex }
            : null
        );

        setGhost(null);
        setSelectedStackId(nextId);
      } else if (ghost.mode === 'move' && ghost.editingStackId) {
        const target = stacks.find((s) => s.id === ghost.editingStackId);
        if (!target) return;
        await submitMoveStack(
          target,
          ghost.xIn,
          ghost.yIn,
          ghost.rotated,
          actorContext
        );
        setGhost(null);
        setSelectedStackId(target.id);
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to save stack');
    }
  };

  const handleStartMoveStack = (stackId: string) => {
    if (!canModifyFloor) return;
    const target = stacks.find((s) => s.id === stackId);
    if (!target) return;
    setSelectedStackId(null);
    setShowApprovalDrawer(false);
    setGhost({
      mode: 'move',
      editingStackId: target.id,
      sku: target.sku,
      xIn: target.xIn,
      yIn: target.yIn,
      casesAcross: target.casesAcross,
      casesDeep: target.casesDeep,
      layers: target.layers,
      rotated: target.rotated,
      receivedDate: target.receivedDate,
      mfgDate: target.mfgDate,
      expiryDate: target.expiryDate,
      manuallyPositioned: true,
    });
  };

  const handleDispatchCases = async (
    stackId: string,
    casesToDispatch: number
  ) => {
    if (!actorContext || !canModifyFloor) return;
    const target = stacks.find((s) => s.id === stackId);
    if (!target) return;
    try {
      await submitDispatchStack(target, casesToDispatch, actorContext);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to dispatch cases'
      );
    }
  };

  const handleResizeStack = async (
    stackId: string,
    nextDims: {
      casesAcross: number;
      casesDeep: number;
      layers: number;
      totalCases: number;
    }
  ) => {
    if (!actorContext || !canModifyFloor) return;
    const target = stacks.find((s) => s.id === stackId);
    if (!target) return;
    try {
      await submitResizeStack(target, nextDims, actorContext);
      setResizeDraft(null);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to resize stack dimensions'
      );
    }
  };

  const handleDeleteStack = async (stackId: string) => {
    if (!actorContext || !canModifyFloor) return;
    const target = stacks.find((s) => s.id === stackId);
    if (!target) return;
    try {
      await submitDeleteStack(target, actorContext);
      setSelectedStackId(null);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to submit stack deletion'
      );
    }
  };

  const handleSubmitLoad = async (input: {
    supplier: string;
    poNumber: string;
    vehicleNumber: string;
    receivedDate: string;
    receivedTime: string;
    lineItems: LoadLineItem[];
  }) => {
    if (!actorContext) return;
    await logReceivedLoad(input, actorContext);
  };

  const handlePlaceLoadItemOnMap = (load: ReceivedLoad, lineIndex: number) => {
    if (!canModifyFloor) return;
    const line = load.lineItems[lineIndex];
    if (!line) return;
    const netGood = Math.max(0, line.casesReceived - line.damagedOrShortCases);
    if (netGood <= 0) return;

    handleStartAddStack({
      sku: line.sku,
      totalCases: netGood,
      receivedDate: load.receivedDate,
      loadId: load.id,
      loadLineIndex: lineIndex,
    });
  };

  const handleSubmitOutbound = async (input: {
    customerRef: string;
    vehicleNumber: string;
    dispatchedDate: string;
    dispatchedTime: string;
    sourceStack: StackComputed;
    casesDispatched: number;
    followedFifo: boolean;
  }) => {
    if (!actorContext) return;
    await logOutboundDelivery(input, actorContext);
  };

  const handleSubmitDamaged = async (input: {
    loadId: string;
    poNumber: string;
    supplier: string;
    sku: string;
    damagedPieces: number;
    reason: DamageReason;
    notes: string;
    reportedDate: string;
  }) => {
    if (!actorContext) return;
    await logDamagedPieces(input, actorContext);
  };

  const handleApproveRequest = async (req: ApprovalRequest) => {
    if (!actualUser || effectiveRole !== 'senior_manager') return;
    const currentStack = stacks.find((s) => s.id === req.stack_id);
    const otherPending = approvalRequests.filter(
      (r) =>
        r.status === 'pending' &&
        r.stack_id === req.stack_id &&
        r.id !== req.id
    );
    await approveApprovalRequest(req, currentStack, otherPending, actualUser);
  };

  const handleRejectRequest = async (req: ApprovalRequest, reason: string) => {
    if (!actualUser || effectiveRole !== 'senior_manager') return;
    const currentStack = stacks.find((s) => s.id === req.stack_id);
    await rejectApprovalRequest(req, currentStack, reason, actualUser);
  };

  const handleExportJson = () => {
    const payload = {
      platform: 'Warehouse Floor Map & Inventory Platform',
      version: 'v1.0',
      exportedAt: new Date().toISOString(),
      activeRole: effectiveRole,
      billingIsolationApplied: effectiveRole === 'billing_manager',
      facility: {
        scale: '1 ft = 12 in',
        totalStockableSqFt: TOTAL_STOCKABLE_SQ_FT,
      },
      summary: {
        totalCases: summary.totalCases,
        totalStacks: summary.totalStacks,
        occupiedSqFt: Number(summary.occupiedSqFt.toFixed(2)),
        coveragePct: Number(summary.coveragePct.toFixed(2)),
      },
      stacks: computedStacks,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warehouse-backup-${getTodayPlainDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = async () => {
    if (!actualUser || effectiveRole !== 'senior_manager') return;
    setGhost(null);
    setSelectedStackId(null);
    await resetFirestoreToDemoStacks(actualUser);
  };

  const handleSignOut = async () => {
    if (actualUser) {
      await updateUserPresence(actualUser.uid, false).catch(() => {});
    }
    const { auth } = getFirebaseServices();
    await signOut(auth);
  };

  if (!isFirebaseConfigured) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-900 shadow-sm">
          <h1 className="font-bold text-base mb-2">Firebase Not Configured</h1>
          <p>
            Missing <code>NEXT_PUBLIC_FIREBASE_*</code> variables in <code>.env.local</code>.
          </p>
        </div>
      </main>
    );
  }

  if (!authReady) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-100">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-slate-700 shadow-xs">
          Connecting to Firebase Auth &amp; Firestore...
        </div>
      </main>
    );
  }

  if (!authUser || needsProfileSetup || !actualUser) {
    return (
      <AuthScreen
        pendingProfileUser={needsProfileSetup ? authUser : null}
        onProfileCreated={(profile) => {
          setUserProfile(profile);
          setNeedsProfileSetup(false);
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  const actorDisplayName = actorContext
    ? formatActorAttribution(actorContext).actorName
    : actualUser.name;

  const showFloorMapSideInspector =
    resolvedPage === 'floor_map' &&
    ((ghost !== null && ghost.mode === 'add' && ghostValidation !== null) ||
      (selectedStack !== null && ghost === null) ||
      (showApprovalDrawer &&
        effectiveRole === 'senior_manager' &&
        ghost === null &&
        selectedStack === null));

  const moveFirstAlertsCount = computedStacks.filter((s) => s.moveFirst).length;
  const nearExpiryCount = computedStacks.filter((s) => {
    const today = new Date();
    const exp = new Date(`${s.expiryDate}T00:00:00`);
    return (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24) <= 30;
  }).length;

  return (
    <div
      className={`min-h-dvh flex transition-colors ${
        resolvedPage === 'inbound_outbound' ? 'bg-[#121012]' : 'bg-[#F3F4F6]'
      }`}
    >
      <Sidebar
        activePage={resolvedPage}
        floorViewMode={floorViewMode}
        inboundOutboundTab={inboundOutboundTab}
        onSelectPage={(page) => {
          setActivePage(page);
          setSelectedStackId(null);
          setSideHoverStackId(null);
          setHighlightedStackId(null);
          setShowApprovalDrawer(false);
        }}
        onSelectFloorView={(mode) => {
          setActivePage('floor_map');
          setFloorViewMode(mode);
          setSideHoverStackId(null);
        }}
        onSelectInboundTab={(tab) => {
          setActivePage('inbound_outbound');
          setInboundOutboundTab(tab);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        effectiveRole={effectiveRole}
        actualUser={actualUser}
        impersonatedStaff={impersonatedStaff}
        pendingApprovalCount={pendingApprovalCount}
        floorCoveragePct={summary.coveragePct}
        onSignOut={handleSignOut}
        onOpenRegisterStaff={() => setRegisterStaffOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          actualUser={actualUser}
          impersonatedStaff={impersonatedStaff}
          effectiveRole={effectiveRole}
          activePage={resolvedPage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenEasySwitch={() => setEasySwitchStep('select_staff')}
          onExitEasySwitch={() => {
            if (actualUser && impersonatedStaff) {
              logEasySwitchEvent(actualUser, impersonatedStaff, 'exit').catch(() => {});
            }
            setImpersonatedStaff(null);
            setGhost(null);
            setSelectedStackId(null);
            setSideHoverStackId(null);
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          brandFilter={brandFilter}
          onBrandFilterChange={setBrandFilter}
          matchingCount={matchedStackIds?.size ?? summary.totalStacks}
          matchingMoveFirstId={matchingMoveFirstId}
          isAddingOrMoving={ghost !== null}
          onAddStackClick={() => handleStartAddStack()}
          onOpenApprovalsClick={() => {
            if (effectiveRole !== 'senior_manager') return;
            setActivePage('floor_map');
            setFloorViewMode('top');
            setGhost(null);
            setSelectedStackId(null);
            setShowApprovalDrawer((v) => !v);
          }}
          onExportJson={handleExportJson}
          onResetDemo={handleResetDemo}
          lastUpdatedAt={lastUpdatedAt}
          lastAuthorisedAt={lastAuthorisedAt}
          lastAuthorisedBy={lastAuthorisedBy}
          pendingApprovalCount={pendingApprovalCount}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-6 space-y-4">
          {(syncError || seedingStatus) && (
            <div
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                syncError
                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {syncError ?? seedingStatus}
            </div>
          )}

          {/* PAGE 1: Executive Bird's-Eye Dashboard */}
          {resolvedPage === 'dashboard' && (
            <DashboardPage
              effectiveRole={effectiveRole}
              allStacks={allComputedStacks}
              visibleStacks={computedStacks}
              summary={summary}
              loads={loads}
              deliveries={deliveries}
              damagedRecords={damagedRecords}
              pendingApprovalCount={pendingApprovalCount}
              skuPrices={skuPrices}
              onUpdateSkuPrice={handleUpdateSkuPrice}
              onOpenFloorMap={(zFilter = 'All') => {
                setZoneFilter(zFilter);
                setFloorViewMode('top');
                setActivePage('floor_map');
              }}
              onOpenApprovals={() => {
                if (effectiveRole !== 'senior_manager') return;
                setActivePage('floor_map');
                setFloorViewMode('top');
                setGhost(null);
                setSelectedStackId(null);
                setShowApprovalDrawer(true);
              }}
            />
          )}

          {/* PAGE 2: Floor Map (Top View + Side View) */}
          {resolvedPage === 'floor_map' && (
            <>
              <RoleInsightsBar
                role={effectiveRole}
                stacks={computedStacks}
                summary={summary}
                pendingCount={pendingApprovalCount}
                onSelectStack={(id) => {
                  setGhost(null);
                  setShowApprovalDrawer(false);
                  setSelectedStackId(id);
                }}
                onOpenApprovals={() => {
                  if (effectiveRole !== 'senior_manager') return;
                  setGhost(null);
                  setSelectedStackId(null);
                  setShowApprovalDrawer((v) => !v);
                }}
                onOpenInboundOutbound={() => setActivePage('inbound_outbound')}
              />

              {/* Keep fixed 2-column layout on desktop so clicking a stack never resizes/zooms the floor map */}
              <div className="grid gap-4 items-start grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-4">
                  {/* Frosted Glassmorphic Left Filter & Alert Overlay */}
                  <div className="rounded-2xl backdrop-blur-md bg-white/80 border border-white shadow-md p-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold uppercase tracking-wider text-slate-500 mr-1">
                        <Filter className="h-3.5 w-3.5 text-[#1A171A]" />
                        Zone:
                      </span>
                      {(['All', ...STOCKABLE_ZONES.map((z) => z.id)] as const).map(
                        (zId) => (
                          <button
                            key={zId}
                            type="button"
                            onClick={() => setZoneFilter(zId)}
                            className={`rounded-xl px-2.5 py-1 text-xs font-display font-bold transition-colors ${
                              zoneFilter === zId
                                ? 'bg-[#1A171A] text-[#D9F93E]'
                                : 'bg-[#F3F4F6] text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {zId === 'All' ? 'All Zones' : `Zone ${zId}`}
                          </button>
                        )
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-tabular">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1 font-display font-bold text-amber-800">
                        <Boxes className="h-3 w-3" />
                        {moveFirstAlertsCount} MOVE FIRST
                      </span>
                      {nearExpiryCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-1 font-display font-bold text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          {nearExpiryCount} ≤30d expiry
                        </span>
                      )}
                      {pendingApprovalCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-[#D9F93E]/70 border border-[#1A171A]/20 px-2.5 py-1 font-display font-bold text-[#1A171A]">
                          {pendingApprovalCount} pending queue
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Brand Quick Pills (when needed alongside Zone filters) */}
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[11px] font-display font-semibold text-slate-500 mr-1">
                      Brand Overlay:
                    </span>
                    {(['All', ...BRANDS] as const).map((brand) => (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => setBrandFilter(brand)}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-display font-semibold transition-colors ${
                          brandFilter === brand
                            ? 'bg-[#D9F93E] text-[#1A171A] border border-[#1A171A]/20'
                            : 'bg-white/70 text-slate-600 border border-slate-200 hover:bg-white'
                        }`}
                      >
                        {brand}
                      </button>
                    ))}
                  </div>

                  {/* Active Canvas: Top View OR Front/Rack Side View */}
                  {floorViewMode === 'top' ? (
                    <WarehouseFloorSvg
                      stacks={computedStacks}
                      selectedStackId={selectedStackId ?? highlightedStackId}
                      matchedStackIds={matchedStackIds}
                      canModifyFloor={canModifyFloor}
                      ghost={canModifyFloor ? ghost : null}
                      ghostValidation={canModifyFloor ? ghostValidation : null}
                      resizePreview={resizePreview}
                      onSelectStack={(id) => {
                        if (ghost) return;
                        setHighlightedStackId(null);
                        setShowApprovalDrawer(false);
                        setResizeDraft(null);
                        setSelectedStackId((curr) => (curr === id ? null : id));
                      }}
                      onDoubleClickStack={(id) => {
                        setResizeDraft(null);
                        handleStartMoveStack(id);
                      }}
                      onMoveGhost={handleMoveGhost}
                      onRotateGhost={handleRotateGhost}
                      onResuggestGhost={handleResuggestGhost}
                      onConfirmGhost={handleConfirmGhost}
                      onCancelGhost={() => setGhost(null)}
                    />
                  ) : (
                    <FloorMapSideView
                      stacks={computedStacks}
                      selectedStackId={selectedStackId ?? highlightedStackId}
                      zoneFilter={zoneFilter}
                      brandFilter={brandFilter}
                      searchQuery={searchQuery}
                      canModifyFloor={canModifyFloor}
                      onHoverStack={(st) => setSideHoverStackId(st?.id ?? null)}
                      onSelectStack={(id) => {
                        setHighlightedStackId(null);
                        setShowApprovalDrawer(false);
                        setResizeDraft(null);
                        setSelectedStackId((curr) => (curr === id ? null : id));
                      }}
                      onAddStackInZone={() => handleStartAddStack()}
                    />
                  )}

                  {/* Floating Below-Canvas Switcher Bar: Top View | Side View */}
                  <div className="flex items-center justify-center">
                    <div
                      className="inline-flex items-center gap-1 rounded-2xl backdrop-blur-md bg-white/85 border border-white shadow-lg p-1.5"
                      role="tablist"
                      aria-label="Floor Map View Perspective"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={floorViewMode === 'top'}
                        onClick={() => {
                          setSideHoverStackId(null);
                          setFloorViewMode('top');
                        }}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-display font-bold transition-all ${
                          floorViewMode === 'top'
                            ? 'bg-[#1A171A] text-[#D9F93E] shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-[#1A171A]'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Top View (2D Plan)
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={floorViewMode === 'side'}
                        onClick={() => {
                          setGhost(null);
                          setFloorViewMode('side');
                        }}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-display font-bold transition-all ${
                          floorViewMode === 'side'
                            ? 'bg-[#1A171A] text-[#D9F93E] shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-[#1A171A]'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Side View (Rack Tiers)
                      </button>
                    </div>
                  </div>

                  <InventoryLedger
                    stacks={computedStacks}
                    selectedStackId={selectedStackId}
                    matchedStackIds={matchedStackIds}
                    onSelectStack={(id) => {
                      setGhost(null);
                      setShowApprovalDrawer(false);
                      setResizeDraft(null);
                      setSelectedStackId(id);
                    }}
                  />
                </div>

                {canModifyFloor &&
                  ghost &&
                  ghost.mode === 'add' &&
                  ghostValidation && (
                    <AddStackPanel
                      ghost={ghost}
                      validation={ghostValidation}
                      onUpdateGhost={handleUpdateGhost}
                      onRotate={handleRotateGhost}
                      onResuggest={handleResuggestGhost}
                      onConfirm={handleConfirmGhost}
                      onCancel={() => setGhost(null)}
                    />
                  )}

                {selectedStack && !ghost && (
                  <StackInspectorPanel
                    key={`${selectedStack.id}-${selectedStack.casesAcross}-${selectedStack.casesDeep}-${selectedStack.layers}-${selectedStack.totalCases}-${selectedStack.status ?? 'approved'}-${canModifyFloor}`}
                    stack={selectedStack}
                    moveFirstForSku={moveFirstForSelectedSku}
                    canModifyFloor={canModifyFloor}
                    draftDimensions={
                      resizeDraft?.stackId === selectedStack.id
                        ? {
                            casesAcross: resizeDraft.casesAcross,
                            casesDeep: resizeDraft.casesDeep,
                            layers: resizeDraft.layers,
                          }
                        : null
                    }
                    resizePreview={resizePreview}
                    onDraftDimensionsChange={(next) => {
                      if (!next) {
                        setResizeDraft(null);
                      } else {
                        setResizeDraft({
                          stackId: selectedStack.id,
                          casesAcross: next.casesAcross,
                          casesDeep: next.casesDeep,
                          layers: next.layers,
                        });
                      }
                    }}
                    onClose={() => {
                      setResizeDraft(null);
                      setSelectedStackId(null);
                      setSideHoverStackId(null);
                    }}
                    onDispatchCases={handleDispatchCases}
                    onResizeStack={handleResizeStack}
                    onStartMove={(id) => {
                      setResizeDraft(null);
                      setFloorViewMode('top');
                      handleStartMoveStack(id);
                    }}
                    onDeleteStack={(id) => {
                      setResizeDraft(null);
                      handleDeleteStack(id);
                    }}
                    onJumpToStack={(id) => {
                      setResizeDraft(null);
                      setSelectedStackId(id);
                    }}
                  />
                )}

                {!ghost &&
                  !selectedStack &&
                  showApprovalDrawer &&
                  effectiveRole === 'senior_manager' && (
                    <ApprovalQueuePanel
                      requests={approvalRequests}
                      canApprove={true}
                      onClose={() => {
                        setHighlightedStackId(null);
                        setShowApprovalDrawer(false);
                      }}
                      onHighlightStack={(stackId) => {
                        setHighlightedStackId((curr) =>
                          curr === stackId ? null : stackId
                        );
                      }}
                      onApprove={handleApproveRequest}
                      onReject={handleRejectRequest}
                    />
                  )}

                {!showFloorMapSideInspector && (
                  <aside
                    aria-label="Floor Inspector Placeholder"
                    className="hidden lg:flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-xs text-slate-600 lg:sticky lg:top-[152px]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1A171A] text-[#D9F93E]">
                        <MapPin className="h-3.5 w-3.5" />
                      </span>
                      <h2 className="font-display text-sm font-bold text-[#1A171A]">
                        Stack &amp; Tier Sheet
                      </h2>
                    </div>
                    <p className="leading-relaxed text-slate-500">
                      Click any stack in Top View (or hover/click a bay in Side View) to inspect
                      layer-by-layer bottle counts, adjust dimensions, dispatch FIFO stock, or
                      drag-and-drop position.
                    </p>
                    <div className="rounded-xl border border-slate-200 bg-[#F3F4F6] p-3 space-y-1.5 text-[11px] font-tabular">
                      <div className="flex justify-between">
                        <span>Total Floor Area:</span>
                        <strong className="font-display text-[#1A171A]">
                          {TOTAL_STOCKABLE_SQ_FT} sq ft
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Active Coverage:</span>
                        <strong className="font-display text-[#1A171A]">
                          {summary.coveragePct.toFixed(1)}% ({summary.occupiedSqFt.toFixed(1)} sq ft)
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Pending Approvals:</span>
                        <strong className="font-display text-amber-700">
                          {pendingApprovalCount}
                        </strong>
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            </>
          )}

          {/* PAGE 3: Inbound & Outbound Logistics (Obsidian Dark Workspace) */}
          {resolvedPage === 'inbound_outbound' && (
            <InboundOutboundPage
              effectiveRole={effectiveRole}
              loads={loads}
              deliveries={deliveries}
              stacks={computedStacks}
              activeTab={inboundOutboundTab}
              onTabChange={setInboundOutboundTab}
              onSubmitLoad={handleSubmitLoad}
              onPlaceOnMap={handlePlaceLoadItemOnMap}
              onSubmitOutbound={handleSubmitOutbound}
            />
          )}

          {/* PAGE 4: Damaged Pieces Quarantine */}
          {resolvedPage === 'damaged_pieces' && (
            <DamagedPiecesPage
              effectiveRole={effectiveRole}
              actorDisplayName={actorDisplayName}
              loads={loads}
              records={damagedRecords}
              onGoToInbound={() => {
                setInboundOutboundTab('dock');
                setActivePage('inbound_outbound');
              }}
              onSubmitDamaged={handleSubmitDamaged}
            />
          )}
        </main>
      </div>

      {/* Easy Account Switch Modals */}
      <EasySwitchModals
        openStep={easySwitchStep}
        actualUser={actualUser}
        users={staffUsers}
        onClose={() => setEasySwitchStep('closed')}
        onStepChange={(step) => setEasySwitchStep(step)}
        onSuccessSwitch={(staff) => {
          logEasySwitchEvent(actualUser, staff, 'enter').catch(() => {});
          setImpersonatedStaff(staff);
          setEasySwitchStep('closed');
          setGhost(null);
          setSelectedStackId(null);
          setSideHoverStackId(null);
          setShowApprovalDrawer(false);
          if (staff.role === 'billing_manager' && activePage === 'damaged_pieces') {
            setActivePage('dashboard');
          } else if (staff.role === 'floor_manager' && activePage === 'dashboard') {
            setActivePage('floor_map');
          }
        }}
      />

      <RegisterStaffModal
        open={registerStaffOpen}
        onClose={() => setRegisterStaffOpen(false)}
      />
    </div>
  );
}
