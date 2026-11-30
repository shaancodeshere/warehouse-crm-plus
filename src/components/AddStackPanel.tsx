'use client';

import { Check, Plus, RotateCw, Sparkles, X } from 'lucide-react';
import {
  BRANDS,
  getEffectiveStackGrid,
  getSkuFillHsl,
  SKU_CATALOGUE,
  SKU_MAP,
} from '@/lib/catalogue';
import { comparePlainDates } from '@/lib/dates';
import { formatInchesAsFeetInches } from '@/lib/facility';
import type { GhostPlacement, PlacementValidation } from '@/lib/types';

interface AddStackPanelProps {
  ghost: GhostPlacement;
  validation: PlacementValidation;
  onUpdateGhost: (patch: Partial<GhostPlacement>, reSuggestIfAuto?: boolean) => void;
  onRotate: () => void;
  onResuggest: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AddStackPanel({
  ghost,
  validation,
  onUpdateGhost,
  onRotate,
  onResuggest,
  onConfirm,
  onCancel,
}: AddStackPanelProps) {
  const skuDef = SKU_MAP[ghost.sku] ?? SKU_CATALOGUE[0];
  const { cols, rows, caseW, caseD, widthIn, depthIn } = getEffectiveStackGrid(
    skuDef,
    ghost.casesAcross,
    ghost.casesDeep,
    ghost.rotated
  );
  const totalCases =
    ghost.totalCasesOverride &&
    ghost.totalCasesOverride > 0 &&
    ghost.totalCasesOverride <= ghost.casesAcross * ghost.casesDeep * ghost.layers
      ? ghost.totalCasesOverride
      : ghost.casesAcross * ghost.casesDeep * ghost.layers;
  const dateOrderValid = comparePlainDates(ghost.expiryDate, ghost.mfgDate) >= 0;
  const canConfirm = validation.valid && dateOrderValid && totalCases > 0;

  return (
    <aside
      aria-label="Add New Stack Configuration"
      className="w-full rounded-[28px] glass-surface text-[#1A171A] dark:text-[#F9FAFB] xl:sticky xl:top-[152px] xl:max-h-[calc(100dvh-170px)] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/25 dark:border-white/15 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D9F93E] text-[#1A171A]">
            <Plus className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-[#1A171A] dark:text-[#F9FAFB]">
              Add New Stack
            </h2>
            <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
              Drag green/red ghost on floor map or adjust specs
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close Add Stack panel"
          className="rounded-lg p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#1A171A] dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-[#F9FAFB] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="panel-scroll p-4 space-y-3.5 text-xs">
        {ghost.loadId && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-medium text-blue-900">
            Linked to Truck Load <span className="font-mono font-bold">{ghost.loadId}</span>
            {ghost.totalCasesOverride
              ? ` · Placing ${ghost.totalCasesOverride} good cases`
              : ''}
          </div>
        )}
        {/* SKU Selector */}
        <div>
          <label htmlFor="add-sku" className="block font-semibold text-slate-700 mb-1">
            Product SKU (26 Catalogue Items)
          </label>
          <div className="flex items-center gap-2">
            <span
              className="h-7 w-7 shrink-0 rounded-md border"
              style={{
                backgroundColor: getSkuFillHsl(skuDef),
                borderColor: skuDef.borderColor,
              }}
              aria-hidden="true"
            />
            <select
              id="add-sku"
              value={ghost.sku}
              onChange={(e) =>
                onUpdateGhost({ sku: e.target.value }, !ghost.manuallyPositioned)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {BRANDS.map((brand) => (
                <optgroup key={brand} label={brand}>
                  {SKU_CATALOGUE.filter((s) => s.brand === brand).map((item) => (
                    <option key={item.sku} value={item.sku}>
                      {item.sku} — {item.sizeCategory} ({item.caseWidthIn}&quot;×{item.caseDepthIn}&quot;)
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Case size: {caseW}&quot; × {caseD}&quot; ({skuDef.bottleGrid} grid @ {skuDef.bottleDiaIn}&quot; dia
            {ghost.rotated ? ', Rotated 90°' : ''})
          </p>
        </div>

        {/* Dimensions */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label htmlFor="cases-across" className="block font-semibold text-slate-700 mb-1">
              Across
            </label>
            <input
              id="cases-across"
              type="number"
              min={1}
              max={12}
              value={ghost.casesAcross}
              onChange={(e) => {
                const v = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                onUpdateGhost({ casesAcross: v }, !ghost.manuallyPositioned);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-semibold text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="cases-deep" className="block font-semibold text-slate-700 mb-1">
              Deep
            </label>
            <input
              id="cases-deep"
              type="number"
              min={1}
              max={12}
              value={ghost.casesDeep}
              onChange={(e) => {
                const v = Math.max(1, Math.min(12, Number(e.target.value) || 1));
                onUpdateGhost({ casesDeep: v }, !ghost.manuallyPositioned);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-semibold text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="layers-count" className="block font-semibold text-slate-700 mb-1">
              Layers
            </label>
            <input
              id="layers-count"
              type="number"
              min={1}
              max={15}
              value={ghost.layers}
              onChange={(e) => {
                const v = Math.max(1, Math.min(15, Number(e.target.value) || 1));
                onUpdateGhost({ layers: v }, false);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-semibold text-slate-900"
            />
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase font-semibold text-slate-500">
              Footprint ({cols}×{rows} grid · {ghost.rotated ? '90°' : '0°'})
            </div>
            <div className="font-mono font-bold text-slate-900">
              {widthIn}&quot; × {depthIn}&quot;
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase font-semibold text-slate-500">Total Cases</div>
            <div className="font-mono font-bold text-emerald-700">{totalCases} cases</div>
          </div>
        </div>

        {/* Dates (Location-agnostic calendar dates) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
          <div>
            <label htmlFor="rec-date" className="block font-semibold text-slate-700 mb-1">
              Warehouse Received Date
            </label>
            <input
              id="rec-date"
              type="date"
              value={ghost.receivedDate}
              onChange={(e) =>
                e.target.value && onUpdateGhost({ receivedDate: e.target.value }, false)
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="mfg-date" className="block font-semibold text-slate-700 mb-1">
                Mfg Date
              </label>
              <input
                id="mfg-date"
                type="date"
                value={ghost.mfgDate}
                onChange={(e) =>
                  e.target.value && onUpdateGhost({ mfgDate: e.target.value }, false)
                }
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="exp-date" className="block font-semibold text-slate-700 mb-1">
                Expiry Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={ghost.expiryDate}
                onChange={(e) =>
                  e.target.value && onUpdateGhost({ expiryDate: e.target.value }, false)
                }
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-slate-900"
              />
            </div>
          </div>
          {!dateOrderValid && (
            <p className="text-[11px] font-semibold text-rose-600">
              Expiry Date must be on or after Manufacturing Date.
            </p>
          )}
        </div>

        {/* Ghost Position & Orientation Controls */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700">Floor Position (1&quot; snap)</span>
            <span className="font-mono font-bold text-slate-900">
              ({ghost.xIn}&quot;, {ghost.yIn}&quot;) · {formatInchesAsFeetInches(ghost.xIn)},{' '}
              {formatInchesAsFeetInches(ghost.yIn)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRotate}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rotate 90° ({ghost.rotated ? '90°' : '0°'})</span>
            </button>
            <button
              type="button"
              onClick={onResuggest}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span>Re-suggest (3&quot;)</span>
            </button>
          </div>

          <div
            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border ${
              validation.valid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {validation.valid
              ? `Ready to place in Zone ${validation.zoneId} (0.05" inset check passed)`
              : validation.reason}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="border-t border-slate-200 p-3 flex items-center gap-2 bg-slate-50 rounded-b-2xl">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canConfirm}
          onClick={onConfirm}
          className="flex-[1.5] inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Place Stack</span>
        </button>
      </div>
    </aside>
  );
}
