'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  MapPinPlus,
  PackageCheck,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { getSkuFillHsl, SKU_CATALOGUE, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate, getTodayPlainDate } from '@/lib/dates';
import { SegmentedProgressBar } from '@/components/SegmentedProgressBar';
import type {
  InboundOutboundTab,
  LoadLineItem,
  OutboundDelivery,
  ReceivedLoad,
  StackComputed,
  UserRole,
} from '@/lib/types';

interface InboundOutboundPageProps {
  effectiveRole: UserRole;
  loads: ReceivedLoad[];
  deliveries: OutboundDelivery[];
  stacks: StackComputed[];
  activeTab?: InboundOutboundTab;
  onTabChange?: (tab: InboundOutboundTab) => void;
  onSubmitLoad: (input: {
    supplier: string;
    poNumber: string;
    vehicleNumber: string;
    receivedDate: string;
    receivedTime: string;
    lineItems: LoadLineItem[];
  }) => Promise<void>;
  onPlaceOnMap: (load: ReceivedLoad, lineIndex: number) => void;
  onSubmitOutbound: (input: {
    customerRef: string;
    vehicleNumber: string;
    dispatchedDate: string;
    dispatchedTime: string;
    sourceStack: StackComputed;
    casesDispatched: number;
    followedFifo: boolean;
  }) => Promise<void>;
}

type ScheduleRange = 'Today' | 'Week' | 'Month';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const SCHEDULE_HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
] as const;

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function getMondayOfWeek(baseDate: Date, offsetWeeks: number): Date {
  const d = new Date(baseDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMon + offsetWeeks * 7);
  return d;
}

function toPlainYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getHourBucket(timeStr: string): string {
  const hourNum = Number(timeStr.split(':')[0]);
  if (!Number.isFinite(hourNum)) return '09:00';
  const clamped = Math.max(7, Math.min(18, hourNum));
  return `${String(clamped).padStart(2, '0')}:00`;
}

export function InboundOutboundPage({
  effectiveRole,
  loads,
  deliveries,
  stacks,
  activeTab: controlledTab,
  onTabChange,
  onSubmitLoad,
  onPlaceOnMap,
  onSubmitOutbound,
}: InboundOutboundPageProps) {
  const [internalTab, setInternalTab] = useState<InboundOutboundTab>('dock');
  const activeTab = controlledTab ?? internalTab;
  const setTab = (next: InboundOutboundTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const canWrite =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';
  const isBilling = effectiveRole === 'billing_manager';

  const [showInboundForm, setShowInboundForm] = useState(false);
  const [selectedLoadId, setSelectedLoadId] = useState<string>(loads[0]?.id ?? '');
  const [dockFilter, setDockFilter] = useState<
    'All' | 'Awaiting' | 'In Transit' | 'Delivered'
  >('All');

  // Inbound Form State
  const [supplier, setSupplier] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [receivedDate, setReceivedDate] = useState(() => getTodayPlainDate());
  const [receivedTime, setReceivedTime] = useState(() => getCurrentTimeHHMM());
  const [lineItems, setLineItems] = useState<LoadLineItem[]>([
    { sku: 'PEP-2L', casesReceived: 63, damagedOrShortCases: 0 },
  ]);
  const [inboundSaving, setInboundSaving] = useState(false);
  const [inboundError, setInboundError] = useState<string | null>(null);

  // Outbound Form State
  const activeStacks = useMemo(
    () => stacks.filter((s) => s.totalCases > 0),
    [stacks]
  );
  const availableSkus = useMemo(() => {
    const set = new Set(activeStacks.map((s) => s.sku));
    return SKU_CATALOGUE.filter((s) => set.has(s.sku));
  }, [activeStacks]);

  const [customerRef, setCustomerRef] = useState('');
  const [outVehicle, setOutVehicle] = useState('');
  const [outDate, setOutDate] = useState(() => getTodayPlainDate());
  const [outTime, setOutTime] = useState(() => getCurrentTimeHHMM());
  const [outSku, setOutSku] = useState(() => availableSkus[0]?.sku ?? 'PEP-2L');
  const [selectedPileId, setSelectedPileId] = useState('');
  const [casesDispatched, setCasesDispatched] = useState(12);
  const [outSaving, setOutSaving] = useState(false);
  const [outError, setOutError] = useState<string | null>(null);

  // Weekly Schedule Board State
  const [scheduleRange, setScheduleRange] = useState<ScheduleRange>('Week');
  const [weekOffset, setWeekOffset] = useState(0);

  // Remaining floor cases per SKU for schedule remaining-to-deliver calculation
  const floorCasesBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of activeStacks) {
      map.set(s.sku, (map.get(s.sku) ?? 0) + s.totalCases);
    }
    return map;
  }, [activeStacks]);

  // FIFO-sorted candidate piles for selected Outbound SKU
  const candidatePiles = useMemo(() => {
    return activeStacks
      .filter((s) => s.sku === outSku)
      .sort((a, b) => a.fifoRank - b.fifoRank);
  }, [activeStacks, outSku]);

  const chosenPile =
    candidatePiles.find((p) => p.id === selectedPileId) ??
    candidatePiles[0] ??
    null;

  const visibleDeliveries = useMemo(() => {
    if (isBilling) {
      return deliveries.filter((d) => d.status === 'approved');
    }
    return deliveries;
  }, [deliveries, isBilling]);

  // Categorized loads for Receiving Dock
  const categorizedLoads = useMemo(() => {
    return loads.map((load) => {
      const placedCount = load.lineItems.filter((l) => l.placedOnMap).length;
      const totalLines = load.lineItems.length;
      const statusLabel: 'Awaiting' | 'In Transit' | 'Delivered' =
        placedCount === 0
          ? 'Awaiting'
          : placedCount < totalLines
          ? 'In Transit'
          : 'Delivered';
      const totalCases = load.lineItems.reduce(
        (sum, li) => sum + (li.casesReceived || 0),
        0
      );
      return { load, statusLabel, placedCount, totalLines, totalCases };
    });
  }, [loads]);

  const filteredLoads = useMemo(() => {
    if (dockFilter === 'All') return categorizedLoads;
    return categorizedLoads.filter((c) => c.statusLabel === dockFilter);
  }, [categorizedLoads, dockFilter]);

  const activeDockEntry =
    filteredLoads.find((c) => c.load.id === selectedLoadId) ??
    filteredLoads[0] ??
    null;

  const handleAddLine = () => {
    setLineItems((prev) => [
      ...prev,
      { sku: 'AQF-2L', casesReceived: 48, damagedOrShortCases: 0 },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    setLineItems((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
    );
  };

  const handleUpdateLine = (idx: number, patch: Partial<LoadLineItem>) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleInboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInboundError(null);
    if (!supplier.trim() || !poNumber.trim() || !vehicleNumber.trim()) {
      setInboundError(
        'Supplier, Delivery Note / PO Number, and Vehicle Number are required.'
      );
      return;
    }
    const validLines = lineItems.filter((l) => l.casesReceived > 0);
    if (validLines.length === 0) {
      setInboundError('Add at least one SKU line item with cases received > 0.');
      return;
    }
    setInboundSaving(true);
    try {
      await onSubmitLoad({
        supplier,
        poNumber,
        vehicleNumber,
        receivedDate,
        receivedTime,
        lineItems: validLines,
      });
      setSupplier('');
      setPoNumber('');
      setVehicleNumber('');
      setLineItems([{ sku: 'PEP-2L', casesReceived: 63, damagedOrShortCases: 0 }]);
      setShowInboundForm(false);
    } catch (err) {
      setInboundError(
        err instanceof Error ? err.message : 'Failed to log inbound load'
      );
    } finally {
      setInboundSaving(false);
    }
  };

  const handleOutboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOutError(null);
    if (!chosenPile) {
      setOutError('No active pile available for the selected SKU.');
      return;
    }
    if (!customerRef.trim() || !outVehicle.trim()) {
      setOutError('Customer / Order Ref and Vehicle Number are required.');
      return;
    }
    const qty = Math.max(
      1,
      Math.min(chosenPile.totalCases, Math.floor(casesDispatched))
    );
    setOutSaving(true);
    try {
      await onSubmitOutbound({
        customerRef,
        vehicleNumber: outVehicle,
        dispatchedDate: outDate,
        dispatchedTime: outTime,
        sourceStack: chosenPile,
        casesDispatched: qty,
        followedFifo: chosenPile.moveFirst,
      });
      setCustomerRef('');
      setOutVehicle('');
    } catch (err) {
      setOutError(
        err instanceof Error ? err.message : 'Failed to log outbound delivery'
      );
    } finally {
      setOutSaving(false);
    }
  };

  // Schedule Board Events (Unified Inbound + Outbound mapped to Week dates & hour slots)
  const weekDates = useMemo(() => {
    const monday = getMondayOfWeek(new Date(), weekOffset);
    return WEEK_DAYS.map((dayName, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        dayName,
        ymd: toPlainYMD(d),
        shortLabel: `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`,
      };
    });
  }, [weekOffset]);

  interface ScheduleCard {
    id: string;
    kind: 'inbound' | 'outbound';
    date: string;
    time: string;
    hourSlot: string;
    title: string;
    refLabel: string;
    sku: string;
    casesMoved: number;
    piecesMoved: number;
    remainingCases: number;
    remainingPieces: number;
    placedOrApproved: boolean;
  }

  const scheduleCards = useMemo<ScheduleCard[]>(() => {
    const cards: ScheduleCard[] = [];

    for (const l of loads) {
      const time = l.receivedTime || '09:00';
      const hourSlot = getHourBucket(time);
      for (let i = 0; i < l.lineItems.length; i++) {
        const li = l.lineItems[i];
        const def = SKU_MAP[li.sku];
        const bpc = def?.bottlesPerCase ?? 24;
        const floorCases = floorCasesBySku.get(li.sku) ?? 0;
        cards.push({
          id: `in-${l.id}-${i}`,
          kind: 'inbound',
          date: l.receivedDate,
          time,
          hourSlot,
          title: l.supplier,
          refLabel: `${l.poNumber} · ${l.vehicleNumber}`,
          sku: li.sku,
          casesMoved: li.casesReceived,
          piecesMoved: li.casesReceived * bpc,
          remainingCases: floorCases,
          remainingPieces: floorCases * bpc,
          placedOrApproved: Boolean(li.placedOnMap),
        });
      }
    }

    for (const d of visibleDeliveries) {
      const time = d.dispatchedTime || '14:00';
      const hourSlot = getHourBucket(time);
      const def = SKU_MAP[d.sku];
      const bpc = def?.bottlesPerCase ?? 24;
      const floorCases = floorCasesBySku.get(d.sku) ?? 0;
      cards.push({
        id: `out-${d.id}`,
        kind: 'outbound',
        date: d.dispatchedDate,
        time,
        hourSlot,
        title: d.customerRef,
        refLabel: `${d.sourcePileId} · ${d.vehicleNumber}`,
        sku: d.sku,
        casesMoved: d.casesDispatched,
        piecesMoved: d.casesDispatched * bpc,
        remainingCases: floorCases,
        remainingPieces: floorCases * bpc,
        placedOrApproved: d.status === 'approved',
      });
    }

    return cards;
  }, [floorCasesBySku, loads, visibleDeliveries]);

  const todayYmd = useMemo(() => getTodayPlainDate(), []);

  return (
    <section
      aria-label="Inbound and Outbound Dark Logistics Workspace"
      className="rounded-3xl bg-[#1A171A] text-white border border-white/10 p-5 shadow-xl space-y-5"
    >
      {/* Obsidian Top Control Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E879F9] text-[#1A171A]">
              <Truck className="h-4 w-4" />
            </span>
            <h2 className="font-display font-bold text-xl tracking-tight text-white">
              Logistics Control &amp; Dispatch
            </h2>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-display font-semibold text-[#F0ABFC] font-tabular">
              {loads.length} inbound · {visibleDeliveries.length} outbound
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {isBilling
              ? 'Read-only financial & schedule audit of approved deliveries.'
              : 'Manage truck dock staging, FIFO MOVE FIRST dispatch, and hourly delivery slots.'}
          </p>
        </div>

        {/* Sub-view Switcher: Dock Split-View | Weekly Schedule Board */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl bg-[#262326] p-1 border border-white/10"
            role="tablist"
            aria-label="Inbound and Outbound view modes"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'dock'}
              onClick={() => setTab('dock')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-display font-bold transition-colors ${
                activeTab === 'dock'
                  ? 'bg-[#E879F9] text-[#1A171A]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Dock Split-View
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'schedule'}
              onClick={() => setTab('schedule')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-display font-bold transition-colors ${
                activeTab === 'schedule'
                  ? 'bg-[#E879F9] text-[#1A171A]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Weekly Schedule Board
            </button>
          </div>

          {canWrite && activeTab === 'dock' && (
            <button
              type="button"
              onClick={() => setShowInboundForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0ABFC] text-[#1A171A] px-3.5 py-2 text-xs font-display font-bold hover:brightness-105 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              {showInboundForm ? 'Hide Truck Form' : 'New Truck Load'}
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: DOCK SPLIT-VIEW (ref10 / ref11 inspired) */}
      {activeTab === 'dock' && (
        <div className="space-y-5">
          {/* Expandable New Inbound Truck Load Form */}
          {showInboundForm && canWrite && (
            <form
              onSubmit={handleInboundSubmit}
              className="rounded-2xl bg-[#262326] border border-[#E879F9]/40 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#F0ABFC]">
                  Register Incoming Supplier Load
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInboundForm(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              {inboundError && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                  {inboundError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-display font-semibold text-slate-300 mb-1">
                    Supplier *
                  </label>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="e.g. Varun Beverages Ltd"
                    className="w-full rounded-xl bg-[#1A171A] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#E879F9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-display font-semibold text-slate-300 mb-1">
                    PO / Delivery Note *
                  </label>
                  <input
                    type="text"
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="PO-2026-441"
                    className="w-full rounded-xl bg-[#1A171A] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#E879F9] focus:outline-none font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-display font-semibold text-slate-300 mb-1">
                    Vehicle Reg *
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="DL-01-TR-8842"
                    className="w-full rounded-xl bg-[#1A171A] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#E879F9] focus:outline-none font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-display font-semibold text-slate-300 mb-1">
                    Arrival Date
                  </label>
                  <input
                    type="date"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    className="w-full rounded-xl bg-[#1A171A] border border-white/15 px-3 py-2 text-xs text-white focus:border-[#E879F9] focus:outline-none font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-display font-semibold text-slate-300 mb-1">
                    Arrival Time
                  </label>
                  <input
                    type="time"
                    value={receivedTime}
                    onChange={(e) => setReceivedTime(e.target.value)}
                    className="w-full rounded-xl bg-[#1A171A] border border-white/15 px-3 py-2 text-xs text-white focus:border-[#E879F9] focus:outline-none font-tabular"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-display font-semibold text-slate-300">
                    Manifest SKU Line Items
                  </span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="inline-flex items-center gap-1 text-xs font-display font-bold text-[#F0ABFC] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Line
                  </button>
                </div>

                {lineItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_1fr_auto] gap-2.5 items-end rounded-xl bg-[#1A171A] border border-white/10 p-3"
                  >
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        SKU
                      </label>
                      <select
                        value={item.sku}
                        onChange={(e) =>
                          handleUpdateLine(idx, { sku: e.target.value })
                        }
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      >
                        {SKU_CATALOGUE.map((s) => (
                          <option key={s.sku} value={s.sku}>
                            {s.sku} — {s.displayName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Cases Received
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={item.casesReceived}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            casesReceived: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        Damaged / Short
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={item.damagedOrShortCases}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            damagedOrShortCases: Math.max(
                              0,
                              Number(e.target.value)
                            ),
                          })
                        }
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      disabled={lineItems.length <= 1}
                      className="rounded-lg p-2 text-slate-400 hover:text-rose-400 hover:bg-white/5 disabled:opacity-30"
                      title="Remove line item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={inboundSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E879F9] text-[#1A171A] px-5 py-2.5 text-xs font-display font-bold hover:brightness-105 disabled:opacity-60"
                >
                  <ArrowDownToLine className="h-4 w-4" />
                  {inboundSaving ? 'Saving Load…' : 'Log Incoming Truck Load'}
                </button>
              </div>
            </form>
          )}

          {/* Split-View Two Columns */}
          <div className="grid grid-cols-1 xl:grid-cols-[1.08fr_1fr] gap-5 items-start">
            {/* LEFT PANEL: Inbound Receiving Dock */}
            <div className="rounded-2xl bg-[#262326] border border-white/10 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                    <ArrowDownToLine className="h-4 w-4 text-[#E879F9]" />
                    Inbound Receiving Dock
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Select any manifest to stage SKUs onto the Floor Map in 1 click.
                  </p>
                </div>

                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-1">
                  {(['All', 'Awaiting', 'In Transit', 'Delivered'] as const).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setDockFilter(status)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-display font-semibold transition-colors ${
                          dockFilter === status
                            ? 'bg-[#E879F9] text-[#1A171A]'
                            : 'bg-[#1A171A] text-slate-400 hover:text-white'
                        }`}
                      >
                        {status}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[0.95fr_1.15fr] gap-3">
                {/* Dock Queue List */}
                <div className="space-y-2 max-h-[470px] overflow-y-auto panel-scroll pr-1">
                  {filteredLoads.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                      No truck loads match &ldquo;{dockFilter}&rdquo;.
                    </div>
                  ) : (
                    filteredLoads.map(
                      ({ load, statusLabel, placedCount, totalLines, totalCases }) => {
                        const isSelected = activeDockEntry?.load.id === load.id;
                        const pillStyle =
                          statusLabel === 'Delivered'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : statusLabel === 'In Transit'
                            ? 'bg-[#E879F9]/20 text-[#F0ABFC] border-[#E879F9]/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30';

                        return (
                          <button
                            key={load.id}
                            type="button"
                            onClick={() => setSelectedLoadId(load.id)}
                            className={`w-full text-left rounded-xl p-3 border transition-all space-y-2 ${
                              isSelected
                                ? 'bg-[#1A171A] border-[#E879F9] shadow-md'
                                : 'bg-[#1A171A]/60 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-xs text-white font-tabular">
                                #{load.poNumber}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-display font-bold ${pillStyle}`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-slate-200 truncate">
                              {load.supplier}
                            </p>
                            <div className="flex items-center justify-between text-[11px] text-slate-400 font-tabular">
                              <span>{load.vehicleNumber}</span>
                              <span>
                                {totalCases}c · {placedCount}/{totalLines} placed
                              </span>
                            </div>
                          </button>
                        );
                      }
                    )
                  )}
                </div>

                {/* Selected Load Detail Card */}
                {activeDockEntry ? (
                  <div className="rounded-xl bg-[#1A171A] border border-white/10 p-4 space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-[#F0ABFC]">
                          Manifest #{activeDockEntry.load.poNumber}
                        </span>
                        <h4 className="font-display font-bold text-base text-white mt-0.5">
                          {activeDockEntry.load.supplier}
                        </h4>
                        <p className="text-[11px] text-slate-400 font-tabular mt-0.5">
                          Vehicle {activeDockEntry.load.vehicleNumber} ·{' '}
                          {formatPlainDate(activeDockEntry.load.receivedDate)}{' '}
                          {activeDockEntry.load.receivedTime}
                        </p>
                      </div>
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-display font-bold font-tabular text-white">
                        {activeDockEntry.totalCases} cases
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Floor Map Staging Progress</span>
                        <span className="font-display font-bold text-white font-tabular">
                          {activeDockEntry.placedCount} / {activeDockEntry.totalLines} lines
                        </span>
                      </div>
                      <SegmentedProgressBar
                        percent={
                          (activeDockEntry.placedCount /
                            Math.max(1, activeDockEntry.totalLines)) *
                          100
                        }
                        segments={12}
                        tone="orchid"
                        darkTrack
                        size="sm"
                      />
                    </div>

                    <div className="space-y-2 max-h-[280px] overflow-y-auto panel-scroll pr-1">
                      {activeDockEntry.load.lineItems.map((line, idx) => {
                        const def = SKU_MAP[line.sku];
                        const pieces =
                          line.casesReceived * (def?.bottlesPerCase ?? 24);
                        return (
                          <div
                            key={`${line.sku}-${idx}`}
                            className="rounded-xl bg-[#262326] border border-white/10 p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2.5 w-2.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor: def
                                      ? getSkuFillHsl(def)
                                      : '#64748b',
                                  }}
                                />
                                <span className="font-display font-bold text-xs text-white">
                                  {line.sku}
                                </span>
                                <span className="text-[11px] text-slate-400 truncate">
                                  {def?.displayName}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 font-tabular mt-0.5">
                                {line.casesReceived} cases ({pieces.toLocaleString('en-IN')} pcs)
                                {line.damagedOrShortCases > 0
                                  ? ` · ${line.damagedOrShortCases} damaged`
                                  : ''}
                              </p>
                            </div>

                            {line.placedOnMap ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1 text-[10px] font-display font-bold text-emerald-300 shrink-0">
                                <CheckCircle2 className="h-3 w-3" />
                                {line.placedStackId ?? 'Placed'}
                              </span>
                            ) : canWrite ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onPlaceOnMap(activeDockEntry.load, idx)
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#E879F9] text-[#1A171A] px-2.5 py-1.5 text-[11px] font-display font-bold hover:brightness-105 shrink-0"
                              >
                                <MapPinPlus className="h-3.5 w-3.5" />
                                Place on Map
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 shrink-0">
                                Awaiting Floor
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#1A171A] border border-white/10 p-6 flex items-center justify-center text-xs text-slate-400">
                    Select a dock manifest to inspect items.
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PANEL: Outbound Dispatch Queue & FIFO Picker */}
            <div className="rounded-2xl bg-[#262326] border border-white/10 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                    <ArrowUpFromLine className="h-4 w-4 text-[#F0ABFC]" />
                    Outbound Dispatch &amp; FIFO Queue
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Candidate stacks are strictly sorted by FIFO MOVE FIRST priority.
                  </p>
                </div>
                <span className="rounded-full bg-[#E879F9]/15 border border-[#E879F9]/30 px-2.5 py-0.5 text-[10px] font-display font-bold text-[#F0ABFC]">
                  FIFO Enforced
                </span>
              </div>

              {canWrite && (
                <form
                  onSubmit={handleOutboundSubmit}
                  className="rounded-xl bg-[#1A171A] border border-white/10 p-3.5 space-y-3"
                >
                  {outError && (
                    <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                      {outError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Customer / Order Ref *
                      </label>
                      <input
                        type="text"
                        value={customerRef}
                        onChange={(e) => setCustomerRef(e.target.value)}
                        placeholder="Metro Cash & Carry #912"
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#E879F9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Dispatch Vehicle *
                      </label>
                      <input
                        type="text"
                        value={outVehicle}
                        onChange={(e) => setOutVehicle(e.target.value)}
                        placeholder="HR-55-DG-2019"
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#E879F9] focus:outline-none font-tabular"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        SKU
                      </label>
                      <select
                        value={outSku}
                        onChange={(e) => {
                          setOutSku(e.target.value);
                          setSelectedPileId('');
                        }}
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      >
                        {availableSkus.map((s) => (
                          <option key={s.sku} value={s.sku}>
                            {s.sku} ({floorCasesBySku.get(s.sku) ?? 0}c)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Source Stack (FIFO)
                      </label>
                      <select
                        value={chosenPile?.id ?? ''}
                        onChange={(e) => setSelectedPileId(e.target.value)}
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      >
                        {candidatePiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.moveFirst ? '★ MOVE FIRST · ' : `#${p.fifoRank} · `}
                            {p.id} ({p.totalCases}c · Exp {p.expiryDate})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Cases to Dispatch
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={chosenPile?.totalCases ?? 1}
                        value={casesDispatched}
                        onChange={(e) =>
                          setCasesDispatched(Math.max(1, Number(e.target.value)))
                        }
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end">
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={outDate}
                        onChange={(e) => setOutDate(e.target.value)}
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-display font-semibold text-slate-400 mb-1">
                        Time
                      </label>
                      <input
                        type="time"
                        value={outTime}
                        onChange={(e) => setOutTime(e.target.value)}
                        className="w-full rounded-lg bg-[#262326] border border-white/15 px-2.5 py-1.5 text-xs text-white font-tabular"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={outSaving || !chosenPile}
                      className="col-span-2 sm:col-span-1 rounded-xl bg-[#E879F9] text-[#1A171A] px-4 py-2 text-xs font-display font-bold hover:brightness-105 disabled:opacity-50"
                    >
                      {outSaving ? 'Dispatching…' : 'Confirm Dispatch'}
                    </button>
                  </div>

                  {chosenPile && !chosenPile.moveFirst && (
                    <div className="rounded-lg bg-amber-500/15 border border-amber-500/35 px-3 py-1.5 text-[11px] text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      Non-FIFO override: earlier stock exists in {candidatePiles[0]?.id}.
                    </div>
                  )}
                </form>
              )}

              {/* Outbound History & Pending Queue */}
              <div className="space-y-2 max-h-[260px] overflow-y-auto panel-scroll pr-1">
                {visibleDeliveries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                    No outbound dispatches recorded yet.
                  </div>
                ) : (
                  visibleDeliveries.slice(0, 12).map((d) => {
                    const def = SKU_MAP[d.sku];
                    return (
                      <div
                        key={d.id}
                        className="rounded-xl bg-[#1A171A] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: def
                                  ? getSkuFillHsl(def)
                                  : '#64748b',
                              }}
                            />
                            <span className="font-display font-bold text-xs text-white truncate">
                              {d.customerRef}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-display font-bold ${
                                d.status === 'approved'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {d.status === 'approved' ? 'Approved' : 'Pending'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 font-tabular mt-0.5 truncate">
                            {d.sku} ({def?.displayName}) · Pile {d.sourcePileId} ·{' '}
                            {d.vehicleNumber} · {d.dispatchedDate} {d.dispatchedTime}
                          </p>
                        </div>
                        <div className="text-right shrink-0 font-tabular">
                          <div className="font-display font-bold text-sm text-[#F0ABFC]">
                            -{d.casesDispatched}c
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {d.followedFifo ? 'FIFO ✓' : 'Override'}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WEEKLY DELIVERY SCHEDULE BOARD (Time-slotted Mon-Sun / 07:00-18:00) */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          {/* Schedule Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#262326] border border-white/10 p-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="rounded-lg bg-[#1A171A] border border-white/15 p-1.5 text-slate-300 hover:text-white"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="rounded-lg bg-[#1A171A] border border-white/15 px-3 py-1.5 text-xs font-display font-bold text-[#F0ABFC] hover:border-[#E879F9]"
              >
                Current Week
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="rounded-lg bg-[#1A171A] border border-white/15 p-1.5 text-slate-300 hover:text-white"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-2 font-display font-bold text-xs text-slate-200 font-tabular">
                {weekDates[0].shortLabel} – {weekDates[6].shortLabel}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E879F9]" />
                  Inbound Receiving
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                  Outbound Delivery
                </span>
              </div>
              <div className="inline-flex rounded-xl bg-[#1A171A] p-1 border border-white/10">
                {(['Today', 'Week', 'Month'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScheduleRange(mode)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-display font-bold transition-colors ${
                      scheduleRange === mode
                        ? 'bg-[#F0ABFC] text-[#1A171A]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Schedule Matrix / List */}
          {scheduleRange === 'Month' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {scheduleCards.length === 0 ? (
                <div className="col-span-full rounded-2xl bg-[#262326] border border-white/10 p-8 text-center text-xs text-slate-400">
                  No inbound or outbound deliveries scheduled yet.
                </div>
              ) : (
                scheduleCards.map((card) => (
                  <div
                    key={card.id}
                    className={`rounded-2xl bg-[#262326] border p-4 space-y-2 ${
                      card.kind === 'inbound'
                        ? 'border-l-4 border-l-[#E879F9] border-white/10'
                        : 'border-l-4 border-l-cyan-400 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-tabular">
                      <span className="inline-flex items-center gap-1 text-[#F0ABFC] font-display font-bold">
                        <Clock className="h-3 w-3" />
                        {card.date} · {card.time}
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-display font-bold uppercase text-white">
                        {card.kind}
                      </span>
                    </div>
                    <div className="font-display font-bold text-sm text-white">
                      {card.sku} · {SKU_MAP[card.sku]?.displayName}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {card.title} ({card.refLabel})
                    </p>
                    <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px] font-tabular">
                      <div>
                        <span className="text-slate-400 block">
                          {card.kind === 'inbound' ? 'Received' : 'Dispatched'}
                        </span>
                        <span className="font-display font-bold text-white">
                          {card.casesMoved}c ({card.piecesMoved.toLocaleString('en-IN')} pcs)
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400 block">Left to Deliver</span>
                        <span className="font-display font-bold text-[#F0ABFC]">
                          {card.remainingCases}c ({card.remainingPieces.toLocaleString('en-IN')} pcs)
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl bg-[#262326] border border-white/10">
              <div
                className={
                  scheduleRange === 'Today' ? 'min-w-[460px]' : 'min-w-[980px]'
                }
              >
                {/* Header Row: Time + Mon..Sun */}
                <div
                  className={`grid border-b border-white/10 bg-[#1A171A]/70 ${
                    scheduleRange === 'Today'
                      ? 'grid-cols-[84px_1fr]'
                      : 'grid-cols-[84px_repeat(7,1fr)]'
                  }`}
                >
                  <div className="p-3 text-[11px] font-display font-bold uppercase text-slate-400">
                    Slot
                  </div>
                  {(scheduleRange === 'Today'
                    ? weekDates.filter((d) => d.ymd === todayYmd)
                    : weekDates
                  ).map((day) => {
                    const isToday = day.ymd === todayYmd;
                    return (
                      <div
                        key={day.ymd}
                        className={`p-3 border-l border-white/10 text-center ${
                          isToday ? 'bg-[#E879F9]/10' : ''
                        }`}
                      >
                        <div className="font-display font-bold text-xs text-white">
                          {day.dayName}
                        </div>
                        <div
                          className={`text-[10px] font-tabular ${
                            isToday ? 'text-[#E879F9] font-bold' : 'text-slate-400'
                          }`}
                        >
                          {day.shortLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Hourly Rows (07:00 - 18:00) */}
                <div className="divide-y divide-white/5">
                  {SCHEDULE_HOURS.map((hour) => {
                    const cols =
                      scheduleRange === 'Today'
                        ? weekDates.filter((d) => d.ymd === todayYmd)
                        : weekDates;

                    return (
                      <div
                        key={hour}
                        className={`grid min-h-[76px] ${
                          scheduleRange === 'Today'
                            ? 'grid-cols-[84px_1fr]'
                            : 'grid-cols-[84px_repeat(7,1fr)]'
                        }`}
                      >
                        <div className="p-2.5 text-[11px] font-display font-semibold font-tabular text-slate-400 flex items-start justify-end pr-3">
                          {hour}
                        </div>

                        {cols.map((day) => {
                          const cellCards = scheduleCards.filter(
                            (c) => c.date === day.ymd && c.hourSlot === hour
                          );

                          return (
                            <div
                              key={`${day.ymd}-${hour}`}
                              className="p-1.5 border-l border-white/10 space-y-1.5 hover:bg-white/[0.02]"
                            >
                              {cellCards.map((card) => (
                                <div
                                  key={card.id}
                                  className={`rounded-xl p-2 bg-[#1A171A] border text-[10px] space-y-1 shadow-xs ${
                                    card.kind === 'inbound'
                                      ? 'border-l-[3px] border-l-[#E879F9] border-white/10'
                                      : 'border-l-[3px] border-l-cyan-400 border-white/10'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 font-tabular">
                                    <span className="font-display font-bold text-white truncate">
                                      {card.sku}
                                    </span>
                                    <span
                                      className={
                                        card.kind === 'inbound'
                                          ? 'text-[#F0ABFC] font-bold'
                                          : 'text-cyan-300 font-bold'
                                      }
                                    >
                                      {card.time}
                                    </span>
                                  </div>
                                  <div className="text-slate-300 font-tabular flex items-center justify-between gap-1">
                                    <span>
                                      {card.kind === 'inbound' ? 'Rec:' : 'Out:'}{' '}
                                      <strong>{card.casesMoved}c</strong> (
                                      {card.piecesMoved}p)
                                    </span>
                                  </div>
                                  <div className="text-slate-400 font-tabular flex items-center justify-between gap-1 pt-0.5 border-t border-white/10">
                                    <span className="inline-flex items-center gap-0.5">
                                      <Layers className="h-2.5 w-2.5" />
                                      Left:
                                    </span>
                                    <span className="font-display font-bold text-white">
                                      {card.remainingCases}c ({card.remainingPieces}p)
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Unscheduled / Archive Summary Footer */}
          <div className="rounded-xl bg-[#262326] border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <PackageCheck className="h-4 w-4 text-[#E879F9]" />
              Showing live Firestore schedule across all 5 warehouse zones
            </span>
            <span className="font-tabular text-[11px] text-slate-400">
              {scheduleCards.length} total scheduled dock operations
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
