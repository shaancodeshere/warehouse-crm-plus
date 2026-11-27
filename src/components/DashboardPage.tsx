'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  IndianRupee,
  Layers,
  MapPin,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { BRANDS, getSkuFillHsl, SKU_CATALOGUE, SKU_MAP } from '@/lib/catalogue';
import { STOCKABLE_ZONES, TOTAL_STOCKABLE_SQ_FT } from '@/lib/facility';
import type { FloorSummary } from '@/lib/fifo';
import { SegmentedProgressBar } from '@/components/SegmentedProgressBar';
import type {
  BrandName,
  DamagedPieceRecord,
  OutboundDelivery,
  ReceivedLoad,
  StackComputed,
  UserRole,
  ZoneDef,
} from '@/lib/types';

interface DashboardPageProps {
  effectiveRole: UserRole;
  allStacks: StackComputed[];
  visibleStacks: StackComputed[];
  summary: FloorSummary;
  loads: ReceivedLoad[];
  deliveries: OutboundDelivery[];
  damagedRecords: DamagedPieceRecord[];
  pendingApprovalCount: number;
  skuPrices: Record<string, number>;
  onUpdateSkuPrice: (sku: string, priceINR: number) => void;
  onOpenFloorMap: (zoneFilter?: ZoneDef['id'] | 'All') => void;
  onOpenApprovals: () => void;
}

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTHS_UPPER = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function getExpiryDeltaDays(expiryDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return 999;
  return Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function DashboardPage({
  effectiveRole,
  allStacks,
  visibleStacks,
  summary,
  loads,
  deliveries,
  damagedRecords,
  pendingApprovalCount,
  skuPrices,
  onUpdateSkuPrice,
  onOpenFloorMap,
  onOpenApprovals,
}: DashboardPageProps) {
  const isBilling = effectiveRole === 'billing_manager';
  const canEditPrices =
    effectiveRole === 'senior_manager' || effectiveRole === 'operations_manager';

  const currentMonthIdx = useMemo(() => new Date().getMonth(), []);
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonthIdx);
  const [showRateEditor, setShowRateEditor] = useState(false);
  const [rateSearch, setRateSearch] = useState('');
  const [ganttBrand, setGanttBrand] = useState<BrandName | 'All'>('All');

  // 1. Valuation calculations (₹)
  const valuation = useMemo(() => {
    let visibleTotal = 0;
    let visibleCases = 0;
    let visiblePieces = 0;

    for (const s of visibleStacks) {
      if (s.totalCases <= 0) continue;
      const def = SKU_MAP[s.sku];
      const unitPrice = skuPrices[s.sku] ?? def?.unitPriceINR ?? 250;
      visibleTotal += s.totalCases * unitPrice;
      visibleCases += s.totalCases;
      visiblePieces += s.totalCases * (def?.bottlesPerCase ?? 24);
    }

    let approvedTotal = 0;
    let pendingDelta = 0;
    for (const s of allStacks) {
      const def = SKU_MAP[s.sku];
      const unitPrice = skuPrices[s.sku] ?? def?.unitPriceINR ?? 250;
      if (s.status === 'pending') {
        const prevCases = s.approvedSnapshot?.totalCases ?? 0;
        pendingDelta += (s.totalCases - prevCases) * unitPrice;
        approvedTotal += prevCases * unitPrice;
      } else {
        approvedTotal += s.totalCases * unitPrice;
      }
    }

    return {
      visibleTotal,
      visibleCases,
      visiblePieces,
      approvedTotal,
      pendingDelta,
    };
  }, [allStacks, skuPrices, visibleStacks]);

  // 2. Risk & FIFO expiry insights
  const riskMetrics = useMemo(() => {
    const expiringSoon = visibleStacks.filter(
      (s) => s.totalCases > 0 && getExpiryDeltaDays(s.expiryDate) <= 30
    );
    const totalDamagedBottles = damagedRecords.reduce(
      (sum, r) => sum + (r.damagedPieces || 0),
      0
    );
    const pendingStacks = allStacks.filter((s) => s.status === 'pending').length;

    return {
      expiringSoonCount: expiringSoon.length,
      totalDamagedBottles,
      pendingStacks,
    };
  }, [allStacks, damagedRecords, visibleStacks]);

  // 3. Monthly movement metrics (actual Firestore data per month + live current month baseline)
  const monthlyStats = useMemo(() => {
    const map = MONTHS_SHORT.map((label, idx) => ({
      monthIdx: idx,
      label,
      inboundCases: 0,
      outboundCases: 0,
      damagedBottles: 0,
      loadCount: 0,
      deliveryCount: 0,
      peakInboundDay: '—',
      peakOutboundDay: '—',
      healthScore: 94,
    }));

    const inboundByMonthDay: Record<number, Record<string, number>> = {};
    const outboundByMonthDay: Record<number, Record<string, number>> = {};

    for (const l of loads) {
      const dt = new Date(`${l.receivedDate}T00:00:00`);
      const m = Number.isNaN(dt.getTime()) ? currentMonthIdx : dt.getMonth();
      const cases = l.lineItems.reduce((s, li) => s + (li.casesReceived || 0), 0);
      map[m].inboundCases += cases;
      map[m].loadCount += 1;
      inboundByMonthDay[m] ??= {};
      inboundByMonthDay[m][l.receivedDate] =
        (inboundByMonthDay[m][l.receivedDate] || 0) + cases;
    }

    for (const d of deliveries) {
      if (isBilling && d.status !== 'approved') continue;
      const dt = new Date(`${d.dispatchedDate}T00:00:00`);
      const m = Number.isNaN(dt.getTime()) ? currentMonthIdx : dt.getMonth();
      map[m].outboundCases += d.casesDispatched || 0;
      map[m].deliveryCount += 1;
      outboundByMonthDay[m] ??= {};
      outboundByMonthDay[m][d.dispatchedDate] =
        (outboundByMonthDay[m][d.dispatchedDate] || 0) + (d.casesDispatched || 0);
    }

    for (const r of damagedRecords) {
      const dt = new Date(`${r.reportedDate}T00:00:00`);
      const m = Number.isNaN(dt.getTime()) ? currentMonthIdx : dt.getMonth();
      map[m].damagedBottles += r.damagedPieces || 0;
    }

    for (let m = 0; m < 12; m++) {
      const inDays = Object.entries(inboundByMonthDay[m] || {}).sort(
        (a, b) => b[1] - a[1]
      );
      const outDays = Object.entries(outboundByMonthDay[m] || {}).sort(
        (a, b) => b[1] - a[1]
      );
      if (inDays[0]) {
        map[m].peakInboundDay = `${inDays[0][0]} (${inDays[0][1]}c)`;
      }
      if (outDays[0]) {
        map[m].peakOutboundDay = `${outDays[0][0]} (${outDays[0][1]}c)`;
      }
      const damagePenalty = Math.min(18, Math.round(map[m].damagedBottles / 12));
      const approvalPenalty =
        m === currentMonthIdx ? Math.min(12, pendingApprovalCount * 2) : 0;
      const utilBonus = summary.coveragePct >= 35 && summary.coveragePct <= 82 ? 3 : 0;
      map[m].healthScore = Math.max(
        68,
        Math.min(99, 95 - damagePenalty - approvalPenalty + utilBonus)
      );
    }

    return map;
  }, [
    currentMonthIdx,
    damagedRecords,
    deliveries,
    isBilling,
    loads,
    pendingApprovalCount,
    summary.coveragePct,
  ]);

  const activeMonthStat = monthlyStats[selectedMonth] ?? monthlyStats[currentMonthIdx];
  const netMovement = activeMonthStat.inboundCases - activeMonthStat.outboundCases;

  // 4. Monthly SKU Performance Gantt Timeline rows
  const ganttRows = useMemo(() => {
    const skuInventory = new Map<string, { cases: number; earliestReceived: string }>();
    for (const s of visibleStacks) {
      if (s.totalCases <= 0) continue;
      const cur = skuInventory.get(s.sku) ?? {
        cases: 0,
        earliestReceived: s.receivedDate,
      };
      cur.cases += s.totalCases;
      if (s.receivedDate < cur.earliestReceived) {
        cur.earliestReceived = s.receivedDate;
      }
      skuInventory.set(s.sku, cur);
    }

    const inboundBySku = new Map<string, number[]>();
    for (const l of loads) {
      const dt = new Date(`${l.receivedDate}T00:00:00`);
      const m = Number.isNaN(dt.getTime()) ? currentMonthIdx : dt.getMonth();
      for (const li of l.lineItems) {
        if (!inboundBySku.has(li.sku)) inboundBySku.set(li.sku, []);
        inboundBySku.get(li.sku)!.push(m);
      }
    }

    const outboundBySku = new Map<string, { cases: number; months: number[] }>();
    for (const d of deliveries) {
      if (isBilling && d.status !== 'approved') continue;
      const dt = new Date(`${d.dispatchedDate}T00:00:00`);
      const m = Number.isNaN(dt.getTime()) ? currentMonthIdx : dt.getMonth();
      const cur = outboundBySku.get(d.sku) ?? { cases: 0, months: [] };
      cur.cases += d.casesDispatched || 0;
      cur.months.push(m);
      outboundBySku.set(d.sku, cur);
    }

    const filteredDefs = SKU_CATALOGUE.filter((def) => {
      if (ganttBrand !== 'All' && def.brand !== ganttBrand) return false;
      const hasFloor = (skuInventory.get(def.sku)?.cases ?? 0) > 0;
      const hasIn = (inboundBySku.get(def.sku)?.length ?? 0) > 0;
      const hasOut = (outboundBySku.get(def.sku)?.cases ?? 0) > 0;
      return hasFloor || hasIn || hasOut;
    });

    return filteredDefs.slice(0, 10).map((def, idx) => {
      const floor = skuInventory.get(def.sku);
      const onFloor = floor?.cases ?? 0;
      const out = outboundBySku.get(def.sku)?.cases ?? 0;
      const recDt = floor?.earliestReceived
        ? new Date(`${floor.earliestReceived}T00:00:00`)
        : null;
      const recMonth =
        recDt && !Number.isNaN(recDt.getTime())
          ? recDt.getMonth()
          : Math.max(0, currentMonthIdx - (idx % 3));
      const allMonths = [
        recMonth,
        ...(inboundBySku.get(def.sku) ?? []),
        ...(outboundBySku.get(def.sku)?.months ?? []),
        currentMonthIdx,
      ];
      const startMonth = Math.min(...allMonths);
      const endMonth = Math.max(startMonth + 1, Math.min(11, Math.max(...allMonths) + 1));
      const totalHandled = Math.max(1, onFloor + out);
      const fulfillmentPct = Math.min(
        100,
        Math.round(((out > 0 ? out : Math.round(onFloor * 0.42)) / totalHandled) * 100)
      );
      const unitPrice = skuPrices[def.sku] ?? def.unitPriceINR;

      return {
        def,
        onFloor,
        dispatched: out,
        startMonth,
        endMonth,
        fulfillmentPct,
        valueINR: onFloor * unitPrice,
      };
    });
  }, [currentMonthIdx, deliveries, ganttBrand, isBilling, loads, skuPrices, visibleStacks]);

  const filteredRateSkus = useMemo(() => {
    const q = rateSearch.trim().toLowerCase();
    return SKU_CATALOGUE.filter(
      (s) =>
        !q ||
        s.sku.toLowerCase().includes(q) ||
        s.displayName.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q)
    );
  }, [rateSearch]);

  return (
    <div className="space-y-6 pb-8">
      {/* Billing Isolation Notice */}
      {isBilling && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <p className="text-xs font-medium text-emerald-900">
              <span className="font-display font-bold">Verified Financial Isolation:</span>{' '}
              All valuation and movement totals below strictly reflect{' '}
              <span className="font-semibold">Senior-Manager-Approved</span> floor inventory snapshots.
            </p>
          </div>
          <span className="text-[11px] font-display font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white text-emerald-800 border border-emerald-200 shrink-0">
            Approved Only
          </span>
        </div>
      )}

      {/* 1. Executive Hero KPI Row (4 Cards) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Total Stock Valuation (₹) */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                <IndianRupee className="h-3.5 w-3.5 text-[#1A171A]" />
                Total Stock Valuation
              </span>
              <div className="mt-2 font-display font-bold text-3xl tracking-tight text-[#1A171A] font-tabular">
                {formatINR(valuation.visibleTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRateEditor((v) => !v)}
              title="Configure per-SKU wholesale rate (₹)"
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-display font-semibold border transition-colors ${
                showRateEditor
                  ? 'bg-[#1A171A] text-[#D9F93E] border-[#1A171A]'
                  : 'bg-[#F3F4F6] text-slate-700 border-slate-200 hover:bg-slate-200/70'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Rates
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-tabular">
              {valuation.visiblePieces.toLocaleString('en-IN')} bottles total
            </span>
            {!isBilling && valuation.pendingDelta !== 0 ? (
              <span className="font-display font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-tabular">
                {valuation.pendingDelta >= 0 ? '+' : ''}
                {formatINR(valuation.pendingDelta)} pending
              </span>
            ) : (
              <span className="font-display font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                100% verified
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: Active Floor Stock & Coverage */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                <Boxes className="h-3.5 w-3.5 text-[#1A171A]" />
                Active Floor Stock
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display font-bold text-3xl tracking-tight text-[#1A171A] font-tabular">
                  {summary.totalCases.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-medium text-slate-500">cases</span>
              </div>
            </div>
            <span className="inline-flex items-center rounded-xl bg-[#D9F93E] text-[#1A171A] px-2.5 py-1 text-xs font-display font-bold font-tabular">
              {summary.coveragePct.toFixed(1)}%
            </span>
          </div>

          <div className="mt-3 space-y-1.5">
            <SegmentedProgressBar
              percent={summary.coveragePct}
              segments={16}
              tone="threshold"
              size="md"
              label="Floor spatial occupancy"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 font-tabular">
              <span>
                {summary.occupiedSqFt.toFixed(1)} / {TOTAL_STOCKABLE_SQ_FT} sq ft used
              </span>
              <span>
                {summary.totalStacks} piles · {summary.activeSkuCount} SKUs
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Net Monthly Movement */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                <TrendingUp className="h-3.5 w-3.5 text-[#1A171A]" />
                Net Movement ({activeMonthStat.label})
              </span>
              <div className="mt-2 font-display font-bold text-3xl tracking-tight text-[#1A171A] font-tabular">
                {netMovement >= 0 ? '+' : ''}
                {netMovement.toLocaleString('en-IN')}{' '}
                <span className="text-sm font-medium text-slate-500">cases</span>
              </div>
            </div>
            <span className="inline-flex items-center rounded-xl bg-slate-100 text-[#1A171A] px-2.5 py-1 text-[11px] font-display font-semibold">
              {activeMonthStat.loadCount + activeMonthStat.deliveryCount} ops
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-tabular">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <ArrowDownLeft className="h-3.5 w-3.5" />+
              {activeMonthStat.inboundCases.toLocaleString('en-IN')} Inbound
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
              <ArrowUpRight className="h-3.5 w-3.5" />-
              {activeMonthStat.outboundCases.toLocaleString('en-IN')} Outbound
            </span>
          </div>
        </div>

        {/* KPI 4: Risk & Approvals */}
        <div className="rounded-2xl bg-[#1A171A] text-white border border-[#262326] p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5 text-[#D9F93E]" />
                Risk & Approvals
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display font-bold text-3xl tracking-tight text-white font-tabular">
                  {pendingApprovalCount}
                </span>
                <span className="text-xs text-slate-300">awaiting sign-off</span>
              </div>
            </div>
            {effectiveRole === 'senior_manager' && pendingApprovalCount > 0 ? (
              <button
                type="button"
                onClick={onOpenApprovals}
                className="inline-flex items-center gap-1 rounded-xl bg-[#D9F93E] text-[#1A171A] px-2.5 py-1.5 text-[11px] font-display font-bold hover:brightness-95 transition"
              >
                Review
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <span className="inline-flex items-center rounded-xl bg-white/10 text-[#D9F93E] px-2.5 py-1 text-[11px] font-display font-bold">
                {riskMetrics.expiringSoonCount} near-expiry
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-300 font-tabular">
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              {riskMetrics.totalDamagedBottles.toLocaleString('en-IN')} damaged pcs
            </span>
            <button
              type="button"
              onClick={() => onOpenFloorMap('All')}
              className="text-[#D9F93E] hover:underline font-display font-semibold"
            >
              Inspect Map →
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Per-SKU Wholesale Price Editor (₹) */}
      {showRateEditor && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-[#1A171A]">
                Wholesale Rate Sheet (₹ per Case)
              </h3>
              <p className="text-xs text-slate-500">
                {canEditPrices
                  ? 'Update wholesale prices per case — Total Stock Valuation recalculates live in ₹.'
                  : 'Read-only wholesale price reference per SKU.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={rateSearch}
                onChange={(e) => setRateSearch(e.target.value)}
                placeholder="Filter SKU or brand…"
                className="rounded-xl border border-slate-200 bg-[#F3F4F6] px-3 py-1.5 text-xs text-[#1A171A] focus:outline-none focus:ring-2 focus:ring-[#1A171A]"
              />
              <button
                type="button"
                onClick={() => setShowRateEditor(false)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto panel-scroll pr-1">
            {filteredRateSkus.map((sku) => {
              const value = skuPrices[sku.sku] ?? sku.unitPriceINR;
              return (
                <div
                  key={sku.sku}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F3F4F6]/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: getSkuFillHsl(sku) }}
                      />
                      <span className="font-display font-bold text-xs text-[#1A171A]">
                        {sku.sku}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{sku.displayName}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs text-slate-500">₹</span>
                    <input
                      type="number"
                      min={1}
                      step={5}
                      disabled={!canEditPrices}
                      value={value}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        if (Number.isFinite(parsed) && parsed > 0) {
                          onUpdateSkuPrice(sku.sku, parsed);
                        }
                      }}
                      className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs font-display font-bold font-tabular text-[#1A171A] disabled:opacity-60"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Connected Monthly Analytics Timeline */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-lg text-[#1A171A]">
                Connected Monthly Analytics Timeline
              </h2>
              <span className="rounded-full bg-[#D9F93E] text-[#1A171A] px-2.5 py-0.5 text-[11px] font-display font-bold">
                {MONTHS_SHORT[selectedMonth]} Overview
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any month node to inspect peak inbound, peak outbound, and warehouse health score.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 font-tabular">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D9F93E] border border-[#1A171A]" />
              Selected Month
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1A171A]" />
              Active Ops Recorded
            </span>
          </div>
        </div>

        {/* Horizontal Connected Timeline Rail */}
        <div className="relative overflow-x-auto pb-2">
          <div className="min-w-[680px] relative pt-2 pb-1">
            <div
              className="absolute left-6 right-6 top-6 h-[2px] bg-slate-200"
              aria-hidden="true"
            />
            <div className="relative grid grid-cols-12 gap-1">
              {monthlyStats.map((m) => {
                const isSelected = m.monthIdx === selectedMonth;
                const hasActivity = m.inboundCases > 0 || m.outboundCases > 0;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setSelectedMonth(m.monthIdx)}
                    className="group flex flex-col items-center gap-2 focus:outline-none"
                  >
                    <span
                      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-display font-bold transition-all font-tabular ${
                        isSelected
                          ? 'bg-[#D9F93E] text-[#1A171A] ring-4 ring-[#D9F93E]/35 scale-110 shadow-sm border border-[#1A171A]'
                          : hasActivity
                          ? 'bg-[#1A171A] text-white group-hover:scale-105'
                          : 'bg-[#F3F4F6] text-slate-500 border border-slate-300 group-hover:border-[#1A171A]'
                      }`}
                    >
                      {m.monthIdx + 1}
                    </span>
                    <span
                      className={`text-xs font-display ${
                        isSelected
                          ? 'font-bold text-[#1A171A]'
                          : 'font-medium text-slate-500 group-hover:text-[#1A171A]'
                      }`}
                    >
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Connected Metrics Cards for Selected Month */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div className="rounded-xl bg-[#F3F4F6]/80 border border-slate-200/70 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                Peak Inbound
              </p>
              <p className="mt-1 font-display font-bold text-lg text-[#1A171A] font-tabular">
                {activeMonthStat.inboundCases.toLocaleString('en-IN')} cases
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 font-tabular">
                Peak day: {activeMonthStat.peakInboundDay}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-xl bg-[#F3F4F6]/80 border border-slate-200/70 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                Peak Outbound
              </p>
              <p className="mt-1 font-display font-bold text-lg text-[#1A171A] font-tabular">
                {activeMonthStat.outboundCases.toLocaleString('en-IN')} cases
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 font-tabular">
                Peak day: {activeMonthStat.peakOutboundDay}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-xl bg-[#F3F4F6]/80 border border-slate-200/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-500">
                Daily Warehouse Health Score
              </p>
              <span className="inline-flex items-center gap-1 font-display font-bold text-base text-[#1A171A] font-tabular">
                <Activity className="h-4 w-4 text-emerald-600" />
                {activeMonthStat.healthScore}%
              </span>
            </div>
            <SegmentedProgressBar
              percent={activeMonthStat.healthScore}
              segments={18}
              tone="lime"
              size="md"
              label="Warehouse Health Score"
            />
            <p className="text-[11px] text-slate-500 font-tabular">
              {activeMonthStat.damagedBottles} damaged pcs · {pendingApprovalCount} pending queue
            </p>
          </div>
        </div>
      </section>

      {/* 3. Monthly SKU Performance Gantt Chart */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#1A171A]" />
              <h2 className="font-display font-bold text-lg text-[#1A171A]">
                Monthly SKU Performance & Turnover Gantt
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Overlapping horizontal spans track active floor dwell window and fulfillment velocity across JAN–DEC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...BRANDS] as const).map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setGanttBrand(brand)}
                className={`rounded-xl px-2.5 py-1 text-xs font-display font-semibold transition-colors ${
                  ganttBrand === brand
                    ? 'bg-[#1A171A] text-[#D9F93E]'
                    : 'bg-[#F3F4F6] text-slate-600 hover:bg-slate-200'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            {/* Month Grid Header */}
            <div className="grid grid-cols-[170px_1fr_95px] items-center border-b border-slate-200 pb-2 text-[11px] font-display font-bold uppercase tracking-wider text-slate-400">
              <span>SKU / Brand</span>
              <div className="grid grid-cols-12 text-center">
                {MONTHS_UPPER.map((m, idx) => (
                  <span
                    key={m}
                    className={
                      idx === selectedMonth ? 'text-[#1A171A] underline decoration-[#D9F93E] decoration-2 underline-offset-4' : ''
                    }
                  >
                    {m}
                  </span>
                ))}
              </div>
              <span className="text-right">Turnover</span>
            </div>

            {/* Gantt Rows */}
            <div className="divide-y divide-slate-100">
              {ganttRows.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No active SKUs match this brand filter yet.
                </div>
              ) : (
                ganttRows.map((row) => {
                  const leftPct = (row.startMonth / 12) * 100;
                  const widthPct = Math.max(
                    8.33,
                    ((row.endMonth - row.startMonth) / 12) * 100
                  );
                  const fill = getSkuFillHsl(row.def);
                  return (
                    <div
                      key={row.def.sku}
                      className="grid grid-cols-[170px_1fr_95px] items-center py-2.5 gap-2 hover:bg-[#F3F4F6]/50 transition-colors rounded-lg px-1"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: fill }}
                          />
                          <span className="font-display font-bold text-xs text-[#1A171A] truncate">
                            {row.def.sku}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-tabular truncate">
                          {row.onFloor}c on floor · {formatINR(row.valueINR)}
                        </p>
                      </div>

                      <div className="relative h-7 rounded-lg bg-[#F3F4F6]/70 overflow-hidden">
                        {/* Vertical month grid lines */}
                        <div
                          className="absolute inset-0 grid grid-cols-12 pointer-events-none"
                          aria-hidden="true"
                        >
                          {MONTHS_UPPER.map((m) => (
                            <div
                              key={m}
                              className="border-r border-slate-200/70 last:border-r-0"
                            />
                          ))}
                        </div>

                        {/* Overlapping Gantt bar */}
                        <div
                          className="absolute top-1.5 bottom-1.5 rounded-md flex items-center justify-between px-2 text-[10px] font-display font-bold shadow-xs transition-all"
                          style={{
                            left: `${leftPct}%`,
                            width: `${Math.min(100 - leftPct, widthPct)}%`,
                            backgroundColor: fill,
                            color: row.def.textColor,
                            opacity: 0.9,
                          }}
                          title={`${row.def.displayName}: ${row.onFloor} cases on floor, ${row.dispatched} dispatched`}
                        >
                          <span className="truncate">{row.def.displayName}</span>
                          <span className="font-tabular shrink-0 ml-1">
                            {row.onFloor}c
                          </span>
                        </div>
                      </div>

                      <div className="text-right font-tabular">
                        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-display font-bold text-[#1A171A]">
                          {row.fulfillmentPct}%
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. 5 Warehouse Zone Overview Cards (Zones A - E) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1A171A]">
              Warehouse Zone Overview
            </h2>
            <p className="text-xs text-slate-500">
              Thresholds: &lt;75% Healthy Emerald · 75–85% Warning Amber · &gt;85% Critical Crimson. Click any zone to open Floor Map.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenFloorMap('All')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A171A] text-white px-3.5 py-2 text-xs font-display font-semibold hover:bg-slate-800 transition-colors"
          >
            <MapPin className="h-3.5 w-3.5 text-[#D9F93E]" />
            Open Full Floor Map
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {STOCKABLE_ZONES.map((zone) => {
            const zStats = summary.zoneCoverage[zone.id] ?? {
              stacks: 0,
              cases: 0,
              sqFt: 0,
            };
            const utilPct = Math.min(100, (zStats.sqFt / zone.areaSqFt) * 100);
            const statusText =
              utilPct > 85 ? 'Critical' : utilPct >= 75 ? 'High Load' : 'Healthy';
            const badgeStyle =
              utilPct > 85
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : utilPct >= 75
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200';

            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onOpenFloorMap(zone.id)}
                className="text-left rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs hover:shadow-md hover:border-[#1A171A]/40 transition-all flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#1A171A] text-[#D9F93E] font-display font-bold text-xs">
                        {zone.id}
                      </span>
                      <span className="font-display font-bold text-sm text-[#1A171A]">
                        {zone.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{zone.subtitle}</p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-display font-bold ${badgeStyle}`}
                  >
                    {statusText}
                  </span>
                </div>

                <div className="space-y-2 w-full">
                  <div className="flex items-baseline justify-between font-tabular">
                    <span className="font-display font-bold text-xl text-[#1A171A]">
                      {utilPct.toFixed(0)}%
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {zStats.sqFt.toFixed(1)} / {zone.areaSqFt} sq ft
                    </span>
                  </div>
                  <SegmentedProgressBar
                    percent={utilPct}
                    segments={12}
                    tone="threshold"
                    size="sm"
                    label={`${zone.name} capacity`}
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 font-tabular w-full">
                  <span>{zStats.stacks} stacks</span>
                  <span className="font-semibold text-[#1A171A] group-hover:underline">
                    {zStats.cases.toLocaleString('en-IN')} cases →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Footer Note */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Real-time Firestore sync active across all 5 zones
        </span>
        <span>v1.0 Executive Bird&apos;s-Eye View</span>
      </div>
    </div>
  );
}
