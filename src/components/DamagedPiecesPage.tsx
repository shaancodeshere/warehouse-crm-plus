'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Boxes,
  PackageX,
  Plus,
  ShieldAlert,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import { getSkuFillHsl, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate, getTodayPlainDate } from '@/lib/dates';
import { SegmentedProgressBar } from '@/components/SegmentedProgressBar';
import {
  DAMAGE_REASONS,
  type DamagedPieceRecord,
  type DamageReason,
  type ReceivedLoad,
  type UserRole,
} from '@/lib/types';

interface DamagedPiecesPageProps {
  effectiveRole: UserRole;
  actorDisplayName: string;
  loads: ReceivedLoad[];
  records: DamagedPieceRecord[];
  onGoToInbound: () => void;
  onSubmitDamaged: (input: {
    loadId: string;
    poNumber: string;
    supplier: string;
    sku: string;
    damagedPieces: number;
    reason: DamageReason;
    notes: string;
    reportedDate: string;
  }) => Promise<void>;
}

const THRESHOLD_OPTIONS = [20, 24, 25] as const;

export function DamagedPiecesPage({
  effectiveRole,
  actorDisplayName,
  loads,
  records,
  onGoToInbound,
  onSubmitDamaged,
}: DamagedPiecesPageProps) {
  const canWrite =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';

  const loadSelectRef = useRef<HTMLSelectElement | null>(null);

  const [showEntryForm, setShowEntryForm] = useState<boolean>(true);
  const [caseThreshold, setCaseThreshold] = useState<20 | 24 | 25>(24);

  const [selectedLoadId, setSelectedLoadId] = useState<string>(
    () => loads[0]?.id ?? ''
  );
  const [selectedSku, setSelectedSku] = useState<string>(
    () => loads[0]?.lineItems[0]?.sku ?? ''
  );
  const [damagedPieces, setDamagedPieces] = useState(1);
  const [reason, setReason] = useState<DamageReason>('Crushed / Dented');
  const [notes, setNotes] = useState('');
  const [reportedDate, setReportedDate] = useState(() => getTodayPlainDate());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] =
    useState<DamagedPieceRecord | null>(null);

  const activeLoad =
    loads.find((l) => l.id === selectedLoadId) ?? loads[0] ?? null;

  // SKUs strictly filtered to the drinks included in the selected inbound load
  const loadSkus = useMemo(() => {
    if (!activeLoad) return [];
    const seen = new Set<string>();
    const list: { sku: string; casesReceived: number }[] = [];
    for (const item of activeLoad.lineItems) {
      if (!seen.has(item.sku)) {
        seen.add(item.sku);
        list.push({ sku: item.sku, casesReceived: item.casesReceived });
      }
    }
    return list;
  }, [activeLoad]);

  const effectiveSku = loadSkus.some((item) => item.sku === selectedSku)
    ? selectedSku
    : (loadSkus[0]?.sku ?? '');

  // KPIs & Pattern Analytics
  const totalPieces = useMemo(
    () => records.reduce((s, r) => s + r.damagedPieces, 0),
    [records]
  );

  const equivalentFullCases = Math.floor(totalPieces / caseThreshold);
  const equivalentRemainderPieces = totalPieces % caseThreshold;

  const topDamagePattern = useMemo(() => {
    if (records.length === 0) return null;
    const patterns = new Map<
      string,
      { sku: string; reason: DamageReason; pieces: number; incidents: number }
    >();
    for (const r of records) {
      const key = `${r.sku}::${r.reason}`;
      const curr = patterns.get(key) ?? {
        sku: r.sku,
        reason: r.reason,
        pieces: 0,
        incidents: 0,
      };
      curr.pieces += r.damagedPieces;
      curr.incidents += 1;
      patterns.set(key, curr);
    }
    return Array.from(patterns.values()).sort((a, b) => b.pieces - a.pieces)[0] ?? null;
  }, [records]);

  const skuSummary = useMemo(() => {
    const map = new Map<
      string,
      { sku: string; pieces: number; incidents: number }
    >();
    for (const r of records) {
      const curr = map.get(r.sku) ?? { sku: r.sku, pieces: 0, incidents: 0 };
      curr.pieces += r.damagedPieces;
      curr.incidents += 1;
      map.set(r.sku, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.pieces - a.pieces);
  }, [records]);

  const reasonSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of records) {
      counts[r.reason] = (counts[r.reason] ?? 0) + r.damagedPieces;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [records]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!activeLoad) {
      setError('Select a registered inbound load first.');
      return;
    }
    if (!effectiveSku) {
      setError('Select a SKU from the chosen inbound load.');
      return;
    }
    if (damagedPieces < 1) {
      setError('Damaged single pieces must be at least 1.');
      return;
    }

    setSaving(true);
    try {
      await onSubmitDamaged({
        loadId: activeLoad.id,
        poNumber: activeLoad.poNumber,
        supplier: activeLoad.supplier,
        sku: effectiveSku,
        damagedPieces,
        reason,
        notes,
        reportedDate,
      });
      setDamagedPieces(1);
      setNotes('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to log damaged pieces'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="Damaged Pieces Quarantine" className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D9F93E] text-[#1A171A]">
            <PackageX className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#1A171A] dark:text-[#F9FAFB]">
              Damaged Pieces &amp; Case Equivalent Monitor
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              Loose damaged bottles linked strictly to registered inbound loads — sellable floor stacks remain intact.
            </p>
          </div>
        </div>

        {canWrite && !showEntryForm && (
          <button
            type="button"
            disabled={loads.length === 0}
            onClick={() => {
              setShowEntryForm(true);
              window.requestAnimationFrame(() => loadSelectRef.current?.focus());
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9F93E] px-4 py-2 text-xs font-display font-bold text-[#1A171A] hover:brightness-95 disabled:opacity-45 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log Damaged Pieces</span>
          </button>
        )}
      </div>

      {/* 3 KPI Cards: Total Damaged Bottles, Damaged Case Equivalent, Top Damage Pattern */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Total Damaged Bottles */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-[#9CA3AF] font-display font-bold uppercase tracking-wider">
            <span>Total Damaged Bottles</span>
            <PackageX className="h-4 w-4 text-rose-500" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-tabular">
            <span className="font-display text-3xl font-bold text-rose-700 dark:text-rose-400">
              {totalPieces.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
              loose pieces across {records.length} logs
            </span>
          </div>
        </div>

        {/* KPI 2: Damaged Case Equivalent (with 20 / 24 / 25 toggle + Segmented Bar) */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-5 shadow-xs flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-display font-bold text-[#1A171A] dark:text-[#F9FAFB] flex items-center gap-1.5 uppercase tracking-wider">
              <Boxes className="h-4 w-4 text-amber-600 dark:text-[#D9F93E]" aria-hidden="true" />
              Case Equivalent
            </span>
            <div
              className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] p-0.5 text-xs leading-tight font-display font-bold"
              role="group"
              aria-label="Bottles per Damaged Case Equivalent threshold"
            >
              {THRESHOLD_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCaseThreshold(t)}
                  className={`rounded-lg px-2 py-0.5 cursor-pointer transition-colors ${
                    caseThreshold === t
                      ? 'bg-[#D9F93E] text-[#1A171A]'
                      : 'text-[#4B5563] hover:bg-slate-200/70 dark:text-[#9CA3AF] dark:hover:bg-white/10'
                  }`}
                >
                  {t}/c
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 font-tabular">
            <span className="font-display text-3xl font-bold text-[#1A171A] dark:text-[#F9FAFB]">
              {equivalentFullCases} cases
            </span>
            <span className="font-display text-xs font-semibold text-amber-700 dark:text-amber-300">
              +{equivalentRemainderPieces} loose ({(totalPieces / caseThreshold).toFixed(2)} eq)
            </span>
          </div>
          <SegmentedProgressBar
            percent={(equivalentRemainderPieces / caseThreshold) * 100}
            segments={caseThreshold === 20 ? 10 : 12}
            tone="rose"
            size="sm"
            label="Progress toward next damaged case equivalent"
          />
        </div>

        {/* KPI 3: Top Damage Pattern */}
        <div className="rounded-2xl border border-[#262326] bg-[#1A171A] text-white dark:border-[#332F33] dark:bg-[#262326] p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 font-display font-bold uppercase tracking-wider">
            <span>Top Damage Pattern</span>
            <TrendingUp className="h-4 w-4 text-[#D9F93E]" aria-hidden="true" />
          </div>
          {topDamagePattern ? (
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-bold text-[#D9F93E] font-tabular">
                  {topDamagePattern.sku}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-xs font-semibold text-white truncate">
                  {topDamagePattern.reason}
                </span>
              </div>
              <div className="text-xs leading-snug font-tabular text-slate-300">
                {topDamagePattern.pieces} pcs across {topDamagePattern.incidents}{' '}
                {topDamagePattern.incidents === 1 ? 'report' : 'reports'}
              </div>
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-400">
              No damage patterns detected yet
            </div>
          )}
        </div>
      </div>

      <div
        className={`grid gap-4 items-start ${
          canWrite && showEntryForm
            ? 'grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]'
            : 'grid-cols-1'
        }`}
      >
        {/* Report Damaged Pieces Form (linked strictly to Registered Inbound Loads) */}
        {canWrite && showEntryForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-4 shadow-xs space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#332F33] pb-2">
              <h3 className="font-display text-sm font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                Report Damaged Pieces
              </h3>
              <button
                type="button"
                onClick={() => setShowEntryForm(false)}
                className="text-xs leading-snug font-semibold text-[#4B5563] hover:text-[#1A171A] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] cursor-pointer"
              >
                Hide
              </button>
            </div>

            {loads.length === 0 ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/35 dark:bg-amber-500/15 p-3 space-y-2 text-amber-950 dark:text-amber-100">
                <p className="font-medium">
                  No registered inbound loads found. Log an incoming supplier load before reporting
                  damaged bottles.
                </p>
                <button
                  type="button"
                  onClick={onGoToInbound}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9F93E] px-3 py-1.5 font-display font-bold text-[#1A171A] hover:brightness-95 cursor-pointer"
                >
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Go to Inbound Truck Loads</span>
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="dmg-load" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                    Registered Inbound Load (PO · Supplier · Date)
                  </label>
                  <select
                    ref={loadSelectRef}
                    id="dmg-load"
                    value={activeLoad?.id ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedLoadId(nextId);
                      const nextLoad = loads.find((l) => l.id === nextId);
                      setSelectedSku(nextLoad?.lineItems[0]?.sku ?? '');
                    }}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-2 font-semibold text-[#1A171A] dark:text-[#F9FAFB]"
                  >
                    {loads.map((load) => (
                      <option key={load.id} value={load.id}>
                        PO {load.poNumber} · {load.supplier} · {formatPlainDate(load.receivedDate)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dmg-sku" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                    SKU (From Selected Inbound Load)
                  </label>
                  <select
                    id="dmg-sku"
                    value={effectiveSku}
                    onChange={(e) => setSelectedSku(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-2 font-tabular font-semibold text-[#1A171A] dark:text-[#F9FAFB]"
                  >
                    {loadSkus.map((item) => (
                      <option key={item.sku} value={item.sku}>
                        {item.sku} ({item.casesReceived} cases on load)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dmg-pieces" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                    Damaged Single Pieces / Bottles
                  </label>
                  <input
                    id="dmg-pieces"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={damagedPieces}
                    onChange={(e) =>
                      setDamagedPieces(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-1.5 font-tabular font-bold text-rose-700 dark:text-rose-400"
                  />
                </div>

                <div>
                  <label htmlFor="dmg-reason" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                    Damage Reason
                  </label>
                  <select
                    id="dmg-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value as DamageReason)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-2 font-semibold text-[#1A171A] dark:text-[#F9FAFB]"
                  >
                    {DAMAGE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dmg-notes" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                    Notes
                  </label>
                  <textarea
                    id="dmg-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Bottles leaked near tailgate during unloading"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-1.5 text-[#1A171A] dark:text-[#F9FAFB] placeholder:text-[#4B5563] dark:placeholder:text-[#9CA3AF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                      Reported By
                    </span>
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-1.5 font-medium text-[#1A171A] dark:text-[#F9FAFB] truncate">
                      {actorDisplayName}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dmg-date" className="block font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
                      Date
                    </label>
                    <input
                      id="dmg-date"
                      type="date"
                      required
                      value={reportedDate}
                      onChange={(e) => setReportedDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] dark:border-[#332F33] dark:bg-[#1A171A] px-2.5 py-1.5 font-tabular text-[#1A171A] dark:text-[#F9FAFB]"
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-lg bg-rose-50 border border-rose-200 dark:bg-rose-500/15 dark:border-rose-500/40 px-2.5 py-2 text-xs leading-snug font-medium text-rose-700 dark:text-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving || !activeLoad || !effectiveSku}
                  className="w-full rounded-xl bg-[#D9F93E] px-3 py-2.5 text-xs font-display font-bold text-[#1A171A] hover:brightness-95 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Log Damaged Pieces'}
                </button>
              </>
            )}
          </form>
        )}

        <div className="space-y-4 text-xs">
          {/* Summary by SKU and Reason */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-4 shadow-xs space-y-2.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#1A171A] dark:text-[#F9FAFB]">
                Damaged Pieces by SKU
              </h3>
              {skuSummary.length === 0 ? (
                <p className="text-[#4B5563] dark:text-[#9CA3AF] py-3">
                  No damaged SKUs logged yet.
                </p>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="border-b border-[#E5E7EB] dark:border-[#332F33] text-xs leading-tight uppercase text-[#4B5563] dark:text-[#9CA3AF]">
                    <tr>
                      <th className="py-1.5">SKU</th>
                      <th className="py-1.5 text-right">Damaged Bottles</th>
                      <th className="py-1.5 text-right">Case Eq. ({caseThreshold}/c)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#332F33]">
                    {skuSummary.map((row) => {
                      const def = SKU_MAP[row.sku];
                      return (
                        <tr key={row.sku}>
                          <td className="py-1.5">
                            <span
                              className="rounded px-1.5 py-0.5 font-tabular text-xs leading-tight font-bold border"
                              style={{
                                backgroundColor: def ? getSkuFillHsl(def) : '#64748b',
                                color: def?.textColor ?? '#ffffff',
                                borderColor: def?.borderColor ?? '#334155',
                              }}
                            >
                              {row.sku}
                            </span>
                          </td>
                          <td className="py-1.5 text-right font-tabular font-bold text-rose-700 dark:text-rose-400">
                            {row.pieces} pcs
                          </td>
                          <td className="py-1.5 text-right font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                            {(row.pieces / caseThreshold).toFixed(2)} eq
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-4 shadow-xs space-y-2.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#1A171A] dark:text-[#F9FAFB]">
                Damaged Pieces by Reason
              </h3>
              {reasonSummary.length === 0 ? (
                <p className="text-[#4B5563] dark:text-[#9CA3AF] py-3">
                  No damage reasons logged yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {reasonSummary.map(([rName, count]) => (
                    <li
                      key={rName}
                      className="flex items-center justify-between rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] dark:bg-[#1A171A] dark:border-[#332F33] px-3 py-1.5"
                    >
                      <span className="font-medium text-[#1A171A] dark:text-[#F9FAFB]">
                        {rName}
                      </span>
                      <span className="font-tabular font-bold text-rose-700 dark:text-rose-400">
                        {count} pcs
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Quarantine Log Table */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                Damaged Quarantine Log ({records.length})
              </h3>
              <span className="inline-flex items-center gap-1 text-xs leading-snug text-[#4B5563] dark:text-[#9CA3AF]">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                Traceable to Inbound POs
              </span>
            </div>

            {records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E7EB] dark:border-[#332F33] p-6 text-center text-[#4B5563] dark:text-[#9CA3AF]">
                No damaged pieces recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F3F4F6] dark:bg-[#1A171A] text-xs leading-tight font-display font-semibold uppercase text-[#4B5563] dark:text-[#9CA3AF] border-b border-[#E5E7EB] dark:border-[#332F33]">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Inbound Load</th>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2 text-right">Pieces</th>
                      <th className="px-3 py-2">Reason &amp; Notes</th>
                      <th className="px-3 py-2">Reported By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#332F33]">
                    {records.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedRecord(r)}
                        className="hover:bg-[#F3F4F6]/80 dark:hover:bg-white/[0.05] cursor-pointer transition-colors"
                        title="Click to open incident glass detail pop-up"
                      >
                        <td className="px-3 py-2 font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                          {formatPlainDate(r.reportedDate)}
                        </td>
                        <td className="px-3 py-2 font-tabular text-[#1A171A] dark:text-[#F9FAFB]">
                          {r.poNumber ? (
                            <>
                              <strong>PO {r.poNumber}</strong>
                              {r.supplier && (
                                <div className="text-xs leading-tight font-sans text-[#4B5563] dark:text-[#9CA3AF]">
                                  {r.supplier}
                                </div>
                              )}
                            </>
                          ) : (
                            <span>{r.sourcePileId ?? r.loadId}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-tabular font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                          {r.sku}
                        </td>
                        <td className="px-3 py-2 text-right font-tabular font-bold text-rose-700 dark:text-rose-400">
                          {r.damagedPieces} pcs
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
                            {r.reason}
                          </div>
                          {r.notes && (
                            <div className="text-xs leading-snug text-[#4B5563] dark:text-[#9CA3AF]">
                              {r.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-xs leading-snug text-[#4B5563] dark:text-[#9CA3AF]">
                          {r.reportedBy}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Glassmorphic Damaged Incident Detail Pop-Up */}
      {selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="damaged-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRecord(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 glass-backdrop"
        >
          <div className="w-full max-w-lg rounded-[28px] glass-surface p-6 space-y-4 text-[#1A171A] dark:text-[#F9FAFB]">
            <div className="flex items-start justify-between gap-3 border-b border-white/25 dark:border-white/15 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#D9F93E] text-[#1A171A]">
                  <PackageX className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="damaged-detail-title"
                    className="font-display text-base font-bold"
                  >
                    Damaged Incident Detail · {selectedRecord.sku}
                  </h3>
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] font-tabular">
                    {formatPlainDate(selectedRecord.reportedDate)} · PO {selectedRecord.poNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close damaged incident detail"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl glass-pill text-[#4B5563] hover:text-[#1A171A] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl glass-pill p-3.5">
                <span className="text-[#4B5563] dark:text-[#9CA3AF] block">
                  Damaged Pieces
                </span>
                <strong className="font-display text-xl font-bold text-rose-700 dark:text-rose-400 font-tabular">
                  {selectedRecord.damagedPieces} bottles
                </strong>
              </div>
              <div className="rounded-2xl glass-pill p-3.5">
                <span className="text-[#4B5563] dark:text-[#9CA3AF] block">
                  Case Eq. ({caseThreshold}/c)
                </span>
                <strong className="font-display text-xl font-bold font-tabular">
                  {(selectedRecord.damagedPieces / caseThreshold).toFixed(2)} eq
                </strong>
              </div>
            </div>

            <div className="rounded-2xl glass-pill p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563] dark:text-[#9CA3AF]">Supplier:</span>
                <strong className="text-right">{selectedRecord.supplier ?? '—'}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563] dark:text-[#9CA3AF]">Damage Reason:</span>
                <strong className="text-right text-rose-700 dark:text-rose-300">
                  {selectedRecord.reason}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563] dark:text-[#9CA3AF]">Reported By:</span>
                <strong className="text-right">{selectedRecord.reportedBy}</strong>
              </div>
              {selectedRecord.notes && (
                <div className="pt-2 border-t border-white/25 dark:border-white/15">
                  <span className="text-[#4B5563] dark:text-[#9CA3AF] block mb-0.5">
                    Notes:
                  </span>
                  <p className="leading-relaxed">{selectedRecord.notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="min-h-[44px] rounded-2xl bg-[#D9F93E] px-5 py-2 text-xs font-display font-bold text-[#1A171A] hover:brightness-95 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
