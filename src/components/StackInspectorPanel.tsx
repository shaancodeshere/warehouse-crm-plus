'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Lock,
  Move,
  PackageMinus,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import { getSkuFillHsl, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate } from '@/lib/dates';
import { formatInchesAsFeetInches } from '@/lib/facility';
import { SegmentedProgressBar } from '@/components/SegmentedProgressBar';
import type {
  ResizePreview,
  StackComputed,
} from '@/lib/types';

interface StackInspectorPanelProps {
  stack: StackComputed;
  moveFirstForSku: StackComputed | null;
  canModifyFloor: boolean;
  draftDimensions: {
    casesAcross: number;
    casesDeep: number;
    layers: number;
  } | null;
  resizePreview: ResizePreview | null;
  onDraftDimensionsChange: (
    next: { casesAcross: number; casesDeep: number; layers: number } | null
  ) => void;
  onClose: () => void;
  onDispatchCases: (stackId: string, casesToDispatch: number) => void;
  onResizeStack: (
    stackId: string,
    nextDims: {
      casesAcross: number;
      casesDeep: number;
      layers: number;
      totalCases: number;
    }
  ) => Promise<void>;
  onStartMove: (stackId: string) => void;
  onDeleteStack: (stackId: string) => void;
  onJumpToStack: (stackId: string) => void;
}

export function StackInspectorPanel({
  stack,
  moveFirstForSku,
  canModifyFloor,
  draftDimensions,
  resizePreview,
  onDraftDimensionsChange,
  onClose,
  onDispatchCases,
  onResizeStack,
  onStartMove,
  onDeleteStack,
  onJumpToStack,
}: StackInspectorPanelProps) {
  const [dispatchQty, setDispatchQty] = useState(
    Math.min(stack.casesPerLayer, stack.totalCases)
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [savingDims, setSavingDims] = useState(false);

  const skuDef = SKU_MAP[stack.sku];

  const editAcross = draftDimensions?.casesAcross ?? stack.casesAcross;
  const editDeep = draftDimensions?.casesDeep ?? stack.casesDeep;
  const editLayers = draftDimensions?.layers ?? stack.layers;

  const dimsChanged =
    editAcross !== stack.casesAcross ||
    editDeep !== stack.casesDeep ||
    editLayers !== stack.layers;
  const maxCapacity = editAcross * editDeep * editLayers;
  const nextCurrentCases = dimsChanged ? maxCapacity : stack.totalCases;
  const previewWidthIn = resizePreview?.widthIn ?? stack.widthIn;
  const previewDepthIn = resizePreview?.depthIn ?? stack.depthIn;
  const isResizeValid = resizePreview ? resizePreview.valid : true;

  const handleDispatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.max(
      1,
      Math.min(stack.totalCases, Math.floor(dispatchQty))
    );
    onDispatchCases(stack.id, clamped);
  };

  const handleSaveDimensions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isResizeValid || !dimsChanged) return;
    setSavingDims(true);
    try {
      await onResizeStack(stack.id, {
        casesAcross: editAcross,
        casesDeep: editDeep,
        layers: editLayers,
        totalCases: nextCurrentCases,
      });
    } finally {
      setSavingDims(false);
    }
  };

  return (
    <aside
      aria-label={`Stack Inspector for ${stack.id}`}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[82dvh] rounded-t-2xl border-t border-slate-300 bg-white shadow-2xl lg:sticky lg:top-[152px] lg:inset-auto lg:z-auto lg:max-h-[calc(100dvh-170px)] lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-xs flex flex-col"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center font-mono text-xs font-extrabold"
            style={{
              backgroundColor: skuDef ? getSkuFillHsl(skuDef) : '#64748b',
              color: skuDef?.textColor ?? '#ffffff',
              borderColor: skuDef?.borderColor ?? '#334155',
            }}
          >
            {stack.id}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-sm font-bold text-slate-900">{stack.sku}</h2>
              {stack.moveFirst ? (
                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                  MOVE FIRST
                </span>
              ) : (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                  FIFO #{stack.fifoRank}
                </span>
              )}
              {stack.status === 'pending' ? (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                  PENDING
                </span>
              ) : (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                  APPROVED
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {skuDef?.brand} · {skuDef?.sizeCategory} ({skuDef?.bottleGrid} @{' '}
              {skuDef?.bottleDiaIn}&quot;)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stack panel"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="panel-scroll p-4 space-y-3.5 text-xs">
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
            <dt className="text-[10px] font-semibold uppercase text-slate-500">
              Total Cases
            </dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-slate-900">
              {stack.totalCases}
            </dd>
            <dd className="text-[11px] text-slate-600">
              {stack.fullLayers} full ({stack.casesPerLayer}/L)
              {stack.looseCases > 0 ? ` + ${stack.looseCases} loose` : ''}
            </dd>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
            <dt className="text-[10px] font-semibold uppercase text-slate-500">
              Floor Position
            </dt>
            <dd className="mt-0.5 font-mono text-sm font-bold text-slate-900">
              Zone {stack.zoneId ?? '?'}
            </dd>
            <dd className="font-mono text-[11px] text-slate-600">
              ({stack.xIn}&quot;, {stack.yIn}&quot;) ·{' '}
              {formatInchesAsFeetInches(stack.xIn)}
            </dd>
          </div>
        </dl>

        <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">Warehouse Received:</span>
            <span className="font-mono font-semibold text-slate-900">
              {formatPlainDate(stack.receivedDate)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Manufacturing Date:</span>
            <span className="font-mono font-semibold text-slate-900">
              {formatPlainDate(stack.mfgDate)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Expiry Date:</span>
            <span className="font-mono font-bold text-amber-700">
              {formatPlainDate(stack.expiryDate)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-1.5 mt-1.5">
            <span className="text-slate-500">Footprint / Layout:</span>
            <span className="font-mono text-slate-700">
              {stack.widthIn}&quot;×{stack.depthIn}&quot; ({stack.casesAcross}×
              {stack.casesDeep}
              {stack.rotated ? ' · Rot 90°' : ''})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Total Bottles:</span>
            <span className="font-display font-bold font-tabular text-slate-900">
              {(stack.totalCases * (skuDef?.bottlesPerCase ?? 24)).toLocaleString('en-IN')} pcs
            </span>
          </div>
        </div>

        {/* Layer-by-Layer Tier Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-[#F3F4F6]/60 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[11px] uppercase tracking-wider text-slate-600">
              Layer-by-Layer Stack ({stack.layers} tiers)
            </span>
            <span className="font-display font-bold text-[11px] font-tabular text-slate-800">
              {Math.min(
                100,
                Math.round(
                  (stack.totalCases / Math.max(1, stack.casesPerLayer * stack.layers)) * 100
                )
              )}
              % full
            </span>
          </div>
          <SegmentedProgressBar
            percent={
              (stack.totalCases / Math.max(1, stack.casesPerLayer * stack.layers)) * 100
            }
            segments={12}
            tone="lime"
            size="sm"
            label="Stack tier fill"
          />
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {Array.from({ length: stack.layers }, (_, idx) => {
              const tier = stack.layers - idx;
              const filledTiers = stack.fullLayers + (stack.looseCases > 0 ? 1 : 0);
              const count =
                tier <= stack.fullLayers
                  ? stack.casesPerLayer
                  : tier === filledTiers
                  ? stack.looseCases
                  : 0;
              return (
                <div
                  key={tier}
                  className={`rounded-lg border px-2 py-1 text-center font-tabular ${
                    count > 0
                      ? 'bg-white border-slate-200 text-slate-900'
                      : 'bg-slate-100/60 border-dashed border-slate-300 text-slate-400'
                  }`}
                >
                  <div className="text-[9px] font-display font-bold uppercase">L{tier}</div>
                  <div className="text-[11px] font-display font-bold">{count}c</div>
                </div>
              );
            })}
          </div>
        </div>

        {!stack.moveFirst && moveFirstForSku && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 space-y-1.5">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-amber-600 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-[11px] leading-snug">
                <strong>FIFO Priority Notice:</strong> Pile{' '}
                <span className="font-mono font-bold">{moveFirstForSku.id}</span>{' '}
                has an earlier expiry ({formatPlainDate(moveFirstForSku.expiryDate)})
                for {stack.sku}.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStack(moveFirstForSku.id)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 underline hover:text-amber-700 cursor-pointer"
            >
              <span>Inspect {moveFirstForSku.id} (MOVE FIRST)</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}

        {canModifyFloor ? (
          <>
            {/* Adjust Stack Dimensions (Across, Deep, Layers) */}
            <form
              onSubmit={handleSaveDimensions}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Ruler className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  Adjust Stack Dimensions
                </span>
                <span className="font-mono text-[10px] font-semibold text-slate-500">
                  {stack.rotated ? '90° Rotated' : '0° Standard'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="edit-across"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Across
                  </label>
                  <input
                    id="edit-across"
                    type="number"
                    min={1}
                    max={12}
                    value={editAcross}
                    onChange={(e) =>
                      onDraftDimensionsChange({
                        casesAcross: Math.max(
                          1,
                          Math.min(12, Number(e.target.value) || 1)
                        ),
                        casesDeep: editDeep,
                        layers: editLayers,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-deep"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Deep
                  </label>
                  <input
                    id="edit-deep"
                    type="number"
                    min={1}
                    max={12}
                    value={editDeep}
                    onChange={(e) =>
                      onDraftDimensionsChange({
                        casesAcross: editAcross,
                        casesDeep: Math.max(
                          1,
                          Math.min(12, Number(e.target.value) || 1)
                        ),
                        layers: editLayers,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-layers"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Layers
                  </label>
                  <input
                    id="edit-layers"
                    type="number"
                    min={1}
                    max={15}
                    value={editLayers}
                    onChange={(e) =>
                      onDraftDimensionsChange({
                        casesAcross: editAcross,
                        casesDeep: editDeep,
                        layers: Math.max(
                          1,
                          Math.min(15, Number(e.target.value) || 1)
                        ),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-2 flex items-center justify-between text-[11px]">
                <div>
                  <div className="text-[10px] uppercase font-semibold text-slate-400">
                    New Footprint
                  </div>
                  <div className="font-mono font-bold text-slate-900">
                    {previewWidthIn}&quot; × {previewDepthIn}&quot;
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    ({formatInchesAsFeetInches(previewWidthIn)} ×{' '}
                    {formatInchesAsFeetInches(previewDepthIn)})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase font-semibold text-slate-400">
                    Max Capacity
                  </div>
                  <div className="font-mono font-bold text-indigo-700">
                    {maxCapacity} cases
                  </div>
                  {dimsChanged && (
                    <div className="font-mono text-[10px] text-slate-500">
                      Cases: {stack.totalCases} → {nextCurrentCases}
                    </div>
                  )}
                </div>
              </div>

              {resizePreview && !resizePreview.valid ? (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                  {resizePreview.reason}
                </div>
              ) : (
                dimsChanged &&
                resizePreview && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800">
                    Valid inside Zone {resizePreview.zoneId} (0.05&quot; inset check passed)
                  </div>
                )
              )}

              <div className="flex items-center gap-2">
                {dimsChanged && (
                  <button
                    type="button"
                    onClick={() => onDraftDimensionsChange(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!isResizeValid || !dimsChanged || savingDims}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savingDims ? 'Saving...' : 'Save Dimensions'}</span>
                </button>
              </div>
            </form>

            {/* Dispatch / Reduce Cases */}
            <form
              onSubmit={handleDispatchSubmit}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <PackageMinus
                    className="h-4 w-4 text-blue-600"
                    aria-hidden="true"
                  />
                  Dispatch / Reduce Cases
                </span>
                <span className="text-[11px] text-slate-500">
                  Removes stack at 0
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onDispatchCases(stack.id, 1)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  -1 Case
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDispatchCases(
                      stack.id,
                      Math.min(stack.casesPerLayer, stack.totalCases)
                    )
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  -1 Layer ({Math.min(stack.casesPerLayer, stack.totalCases)})
                </button>
                {stack.looseCases > 0 && (
                  <button
                    type="button"
                    onClick={() => onDispatchCases(stack.id, stack.looseCases)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Clear Loose ({stack.looseCases})
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="dispatch-qty" className="sr-only">
                  Cases to dispatch
                </label>
                <input
                  id="dispatch-qty"
                  type="number"
                  min={1}
                  max={stack.totalCases}
                  value={dispatchQty}
                  onChange={(e) =>
                    setDispatchQty(
                      Math.max(
                        1,
                        Math.min(stack.totalCases, Number(e.target.value) || 1)
                      )
                    )
                  }
                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-bold text-slate-900"
                />
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Dispatch {dispatchQty} {dispatchQty === 1 ? 'Case' : 'Cases'}
                </button>
              </div>
            </form>

            {/* Move & 2-Click Delete */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onStartMove(stack.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Move className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span>Move / Rotate Stack on Map</span>
              </button>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-rose-900">
                    {confirmingDelete
                      ? `Confirm permanent deletion of ${stack.id}?`
                      : 'Remove entire pile from floor'}
                  </span>
                  {!confirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDeleteStack(stack.id)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-2 text-slate-600">
            <Lock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Read-only inspection mode for your current role.</span>
          </div>
        )}
      </div>
    </aside>
  );
}
