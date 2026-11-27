'use client';

import { useMemo, useState } from 'react';
import { PackageX, ShieldAlert } from 'lucide-react';
import { getSkuFillHsl, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate, getTodayPlainDate } from '@/lib/dates';
import {
  DAMAGE_REASONS,
  type DamagedPieceRecord,
  type DamageReason,
  type StackComputed,
  type UserRole,
} from '@/lib/types';

interface DamagedPiecesPageProps {
  effectiveRole: UserRole;
  actorDisplayName: string;
  stacks: StackComputed[];
  records: DamagedPieceRecord[];
  onSubmitDamaged: (input: {
    sourceStack: StackComputed;
    damagedPieces: number;
    casesDeducted: number;
    bottlesPerCase: number;
    reason: DamageReason;
    notes: string;
    reportedDate: string;
  }) => Promise<void>;
}

export function DamagedPiecesPage({
  effectiveRole,
  actorDisplayName,
  stacks,
  records,
  onSubmitDamaged,
}: DamagedPiecesPageProps) {
  const canWrite =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';

  const activeStacks = useMemo(
    () =>
      stacks
        .filter((s) => s.totalCases > 0)
        .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
    [stacks]
  );

  const [sourcePileId, setSourcePileId] = useState(
    () => activeStacks[0]?.id ?? ''
  );
  const [damagedPieces, setDamagedPieces] = useState(3);
  const [customCasesDeducted, setCustomCasesDeducted] = useState<number | null>(
    null
  );
  const [reason, setReason] = useState<DamageReason>('Crushed / Dented');
  const [notes, setNotes] = useState('');
  const [reportedDate, setReportedDate] = useState(() => getTodayPlainDate());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedStack =
    activeStacks.find((s) => s.id === sourcePileId) ?? activeStacks[0] ?? null;
  const skuDef = selectedStack ? SKU_MAP[selectedStack.sku] : null;
  const bottlesPerCase = skuDef?.bottlesPerCase ?? 12;
  const autoCasesDeducted = Math.min(
    selectedStack?.totalCases ?? 0,
    Math.ceil(Math.max(1, damagedPieces) / bottlesPerCase)
  );
  const casesDeducted =
    customCasesDeducted !== null ? customCasesDeducted : autoCasesDeducted;

  // Summary grouped by SKU and Reason
  const skuSummary = useMemo(() => {
    const map = new Map<
      string,
      { sku: string; pieces: number; cases: number; topReason: Record<string, number> }
    >();
    for (const r of records) {
      const curr = map.get(r.sku) ?? {
        sku: r.sku,
        pieces: 0,
        cases: 0,
        topReason: {},
      };
      curr.pieces += r.damagedPieces;
      curr.cases += r.casesDeducted;
      curr.topReason[r.reason] = (curr.topReason[r.reason] ?? 0) + r.damagedPieces;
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

  const totalPieces = records.reduce((s, r) => s + r.damagedPieces, 0);
  const totalCasesQuarantined = records.reduce((s, r) => s + r.casesDeducted, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedStack) {
      setError('Select a source pile from active stock.');
      return;
    }
    if (damagedPieces < 1) {
      setError('Damaged single pieces must be at least 1.');
      return;
    }
    if (casesDeducted > selectedStack.totalCases) {
      setError('Cases deducted cannot exceed available cases in the source pile.');
      return;
    }

    setSaving(true);
    try {
      await onSubmitDamaged({
        sourceStack: selectedStack,
        damagedPieces,
        casesDeducted,
        bottlesPerCase,
        reason,
        notes,
        reportedDate,
      });
      setDamagedPieces(1);
      setCustomCasesDeducted(null);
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
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <PackageX className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Damaged Pieces &amp; Bottle Quarantine
            </h2>
            <p className="text-xs text-slate-500">
              {canWrite
                ? 'Log damaged individual bottles/pieces moved to quarantine and deduct equivalent cases from sellable stock.'
                : 'Read-only view of quarantined damaged pieces by SKU and reason.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5">
            <span className="text-rose-700 font-medium">Total Damaged: </span>
            <strong className="font-mono text-rose-950">{totalPieces} pcs</strong>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <span className="text-slate-600 font-medium">Cases Quarantined: </span>
            <strong className="font-mono text-slate-900">
              {totalCasesQuarantined} cases
            </strong>
          </div>
        </div>
      </div>

      <div
        className={`grid gap-4 items-start ${
          canWrite
            ? 'grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]'
            : 'grid-cols-1'
        }`}
      >
        {canWrite && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Report Damaged Pieces
            </h3>

            <div>
              <label htmlFor="dmg-pile" className="block font-semibold text-slate-700 mb-1">
                Source Pile / SKU
              </label>
              <select
                id="dmg-pile"
                value={selectedStack?.id ?? ''}
                onChange={(e) => {
                  setSourcePileId(e.target.value);
                  setCustomCasesDeducted(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono font-semibold text-slate-900"
              >
                {activeStacks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.sku} ({s.totalCases} cases left)
                  </option>
                ))}
              </select>
              {skuDef && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Pack config: {skuDef.bottleGrid} ={' '}
                  <strong>{bottlesPerCase} bottles/case</strong>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dmg-pieces" className="block font-semibold text-slate-700 mb-1">
                  Damaged Single Pieces
                </label>
                <input
                  id="dmg-pieces"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={damagedPieces}
                  onChange={(e) => {
                    setDamagedPieces(Math.max(1, Number(e.target.value) || 1));
                    setCustomCasesDeducted(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-rose-700"
                />
              </div>
              <div>
                <label htmlFor="dmg-cases" className="block font-semibold text-slate-700 mb-1">
                  Cases Deducted
                </label>
                <input
                  id="dmg-cases"
                  type="number"
                  min={0}
                  max={selectedStack?.totalCases ?? 999}
                  value={casesDeducted}
                  onChange={(e) =>
                    setCustomCasesDeducted(
                      Math.max(
                        0,
                        Math.min(
                          selectedStack?.totalCases ?? 999,
                          Number(e.target.value) || 0
                        )
                      )
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-slate-900"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Auto-calculates {autoCasesDeducted} case(s) for {damagedPieces} bottle(s) (@{' '}
              {bottlesPerCase}/case). Set to 0 if pulling more bottles from an already-opened case.
            </p>

            <div>
              <label htmlFor="dmg-reason" className="block font-semibold text-slate-700 mb-1">
                Damage Reason
              </label>
              <select
                id="dmg-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as DamageReason)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-semibold text-slate-900"
              >
                {DAMAGE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dmg-notes" className="block font-semibold text-slate-700 mb-1">
                Notes
              </label>
              <textarea
                id="dmg-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Top layer corner crushed during pallet shift"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="block font-semibold text-slate-700 mb-1">
                  Reported By
                </span>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700 truncate">
                  {actorDisplayName}
                </div>
              </div>
              <div>
                <label htmlFor="dmg-date" className="block font-semibold text-slate-700 mb-1">
                  Date
                </label>
                <input
                  id="dmg-date"
                  type="date"
                  required
                  value={reportedDate}
                  onChange={(e) => setReportedDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-2 text-[11px] font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || !selectedStack}
              className="w-full rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Recording Quarantine...' : 'Move to Damaged Quarantine & Deduct'}
            </button>
          </form>
        )}

        <div className="space-y-4 text-xs">
          {/* Summary by SKU and Reason */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Damaged Summary by SKU
              </h3>
              {skuSummary.length === 0 ? (
                <p className="text-slate-500 py-3">No damaged SKUs logged yet.</p>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="py-1.5">SKU</th>
                      <th className="py-1.5 text-right">Pieces</th>
                      <th className="py-1.5 text-right">Cases Deducted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {skuSummary.map((row) => {
                      const def = SKU_MAP[row.sku];
                      return (
                        <tr key={row.sku}>
                          <td className="py-1.5">
                            <span
                              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold border"
                              style={{
                                backgroundColor: def ? getSkuFillHsl(def) : '#64748b',
                                color: def?.textColor ?? '#ffffff',
                                borderColor: def?.borderColor ?? '#334155',
                              }}
                            >
                              {row.sku}
                            </span>
                          </td>
                          <td className="py-1.5 text-right font-mono font-bold text-rose-700">
                            {row.pieces} pcs
                          </td>
                          <td className="py-1.5 text-right font-mono text-slate-700">
                            {row.cases}c
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Damaged Summary by Reason
              </h3>
              {reasonSummary.length === 0 ? (
                <p className="text-slate-500 py-3">No damage reasons logged yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {reasonSummary.map(([rName, count]) => (
                    <li
                      key={rName}
                      className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5"
                    >
                      <span className="font-medium text-slate-800">{rName}</span>
                      <span className="font-mono font-bold text-rose-700">
                        {count} pcs
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Quarantine Log Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Damaged Quarantine Log ({records.length})
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                Live Firestore sync
              </span>
            </div>

            {records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
                No damaged pieces recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[10px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Pile / SKU</th>
                      <th className="px-3 py-2 text-right">Pieces</th>
                      <th className="px-3 py-2 text-right">Cases Ded.</th>
                      <th className="px-3 py-2">Reason &amp; Notes</th>
                      <th className="px-3 py-2">Reported By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {formatPlainDate(r.reportedDate)}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          <strong>{r.sourcePileId}</strong> · {r.sku}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-rose-700">
                          {r.damagedPieces} pcs
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-800">
                          -{r.casesDeducted}c
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{r.reason}</div>
                          {r.notes && (
                            <div className="text-[11px] text-slate-500">{r.notes}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-600">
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
    </section>
  );
}
