'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Boxes,
  Layers,
  Package,
  Plus,
  Sparkles,
} from 'lucide-react';
import { getSkuFillHsl, SKU_MAP } from '@/lib/catalogue';
import { STOCKABLE_ZONES } from '@/lib/facility';
import type { BrandName, StackComputed, ZoneDef } from '@/lib/types';

interface FloorMapSideViewProps {
  stacks: StackComputed[];
  selectedStackId: string | null;
  zoneFilter: ZoneDef['id'] | 'All';
  brandFilter: BrandName | 'All';
  searchQuery: string;
  canModifyFloor: boolean;
  onHoverStack: (stack: StackComputed | null) => void;
  onSelectStack: (stackId: string) => void;
  onAddStackInZone: () => void;
  hideHoverTooltip?: boolean;
}

const STANDARD_MAX_HEIGHT_LAYERS = 8;

export function FloorMapSideView({
  stacks,
  selectedStackId,
  zoneFilter,
  brandFilter,
  searchQuery,
  canModifyFloor,
  onHoverStack,
  onSelectStack,
  onAddStackInZone,
  hideHoverTooltip = false,
}: FloorMapSideViewProps) {
  const [hoveredStack, setHoveredStack] = useState<StackComputed | null>(null);

  const visibleZones = useMemo(
    () =>
      zoneFilter === 'All'
        ? STOCKABLE_ZONES
        : STOCKABLE_ZONES.filter((z) => z.id === zoneFilter),
    [zoneFilter]
  );

  const stacksByZone = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<ZoneDef['id'], StackComputed[]>();
    for (const z of STOCKABLE_ZONES) map.set(z.id, []);

    for (const s of stacks) {
      if (!s.zoneId) continue;
      if (zoneFilter !== 'All' && s.zoneId !== zoneFilter) continue;
      const def = SKU_MAP[s.sku];
      if (brandFilter !== 'All' && def?.brand !== brandFilter) continue;
      if (
        q &&
        !s.sku.toLowerCase().includes(q) &&
        !s.id.toLowerCase().includes(q) &&
        !(def?.displayName.toLowerCase().includes(q) ?? false)
      ) {
        continue;
      }
      map.get(s.zoneId)?.push(s);
    }

    for (const list of map.values()) {
      list.sort((a, b) => a.xIn - b.xIn || a.yIn - b.yIn);
    }
    return map;
  }, [brandFilter, searchQuery, stacks, zoneFilter]);

  const activeHoverSku = hoveredStack ? SKU_MAP[hoveredStack.sku] : null;
  const activeHoverPieces = hoveredStack
    ? hoveredStack.totalCases * (activeHoverSku?.bottlesPerCase ?? 24)
    : 0;

  return (
    <div className="relative space-y-5">
      {/* High-Contrast Hover Card */}
      {hoveredStack && !hideHoverTooltip && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 lg:left-auto lg:right-8 lg:bottom-8 lg:translate-x-0 z-40 pointer-events-none rounded-[28px] bg-white/95 text-gray-900 border border-gray-200 shadow-xl backdrop-blur-md dark:bg-[#141318]/95 dark:text-gray-100 dark:border-white/15 px-5 py-4 min-w-[270px] max-w-[calc(100vw-24px)]"
          role="tooltip"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-md border border-black/15 shrink-0"
                style={{
                  backgroundColor: activeHoverSku
                    ? getSkuFillHsl(activeHoverSku)
                    : '#64748b',
                }}
              />
              <span className="font-display font-bold text-sm text-gray-900 dark:text-white">
                {hoveredStack.id}
              </span>
            </div>
            <span className="rounded-full bg-[#D9F93E] text-[#1A171A] px-2 py-0.5 text-[10px] font-display font-bold">
              Zone {hoveredStack.zoneId}
            </span>
          </div>

          <p className="mt-1.5 text-xs font-semibold text-gray-900 dark:text-white">
            {activeHoverSku?.displayName ?? hoveredStack.sku}{' '}
            <span className="text-gray-600 dark:text-gray-300">
              ({hoveredStack.sku})
            </span>
          </p>

          <div className="mt-2 pt-2 border-t border-gray-200 dark:border-white/15 flex items-center justify-between text-xs font-tabular">
            <span className="font-display font-bold text-gray-900 dark:text-[#D9F93E]">
              {hoveredStack.totalCases} cases · {activeHoverPieces.toLocaleString('en-IN')} pcs
            </span>
            <span className="text-gray-600 dark:text-gray-300">
              {hoveredStack.layers} high
            </span>
          </div>
        </div>
      )}

      {/* Rack Elevation Grouped by Warehouse Zone */}
      <div className="space-y-4">
        {visibleZones.map((zone) => {
          const zStacks = stacksByZone.get(zone.id) ?? [];
          const totalZoneCases = zStacks.reduce((sum, s) => sum + s.totalCases, 0);

          return (
            <div
              key={zone.id}
              className="rounded-2xl bg-white border border-[#E5E7EB] dark:bg-[#262326] dark:border-[#332F33] p-4 shadow-xs"
            >
              {/* Zone Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E5E7EB] dark:border-[#332F33]">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D9F93E] text-[#1A171A] font-display font-bold text-xs">
                    {zone.id}
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#1A171A] dark:text-[#F9FAFB]">
                      {zone.name} · Front Rack Elevation
                    </h3>
                    <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                      {zone.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-tabular">
                  <span className="rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] dark:bg-[#1A171A] dark:border-[#332F33] px-2.5 py-1 font-display font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
                    {zStacks.length} piles · {totalZoneCases.toLocaleString('en-IN')} cases
                  </span>
                  {canModifyFloor && (
                    <button
                      type="button"
                      onClick={onAddStackInZone}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#D9F93E] text-[#1A171A] px-2.5 py-1 font-display font-bold hover:brightness-95 transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Bay
                    </button>
                  )}
                </div>
              </div>

              {/* Side Elevation Bays Canvas */}
              {zStacks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5E7EB] dark:border-[#332F33] bg-[#F3F4F6] dark:bg-[#1A171A]/70 py-8 flex flex-col items-center justify-center text-center gap-2">
                  <Boxes className="h-6 w-6 text-[#4B5563] dark:text-[#9CA3AF]" />
                  <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                    Open floor span in {zone.name} — 100% headroom available (up to 8 tiers high).
                  </p>
                  {canModifyFloor && (
                    <button
                      type="button"
                      onClick={onAddStackInZone}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#D9F93E] text-[#1A171A] px-3 py-1.5 text-xs font-display font-bold cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Place New Stack
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto pb-2">
                  <div className="min-w-max flex items-end gap-3 pt-4 pb-2 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1A171A] border border-[#E5E7EB] dark:border-[#332F33] relative">
                    {/* Left Y-axis Tier Ruler */}
                    <div className="flex flex-col-reverse justify-between h-[208px] pr-2 border-r border-[#E5E7EB] dark:border-[#332F33] text-[10px] font-display font-semibold text-[#4B5563] dark:text-[#9CA3AF] font-tabular select-none shrink-0">
                      {Array.from(
                        { length: STANDARD_MAX_HEIGHT_LAYERS },
                        (_, idx) => (
                          <span key={idx} className="leading-none">
                            L{idx + 1}
                          </span>
                        )
                      )}
                    </div>

                    {/* Individual Stack Towers */}
                    {zStacks.map((stack) => {
                      const def = SKU_MAP[stack.sku];
                      const fill = def ? getSkuFillHsl(def) : '#64748b';
                      const isSelected = selectedStackId === stack.id;
                      const maxTiers = Math.max(
                        STANDARD_MAX_HEIGHT_LAYERS,
                        stack.layers
                      );
                      const filledLayers = Math.max(
                        1,
                        Math.min(
                          stack.layers,
                          stack.fullLayers + (stack.looseCases > 0 ? 1 : 0)
                        )
                      );
                      const emptyHeadroom = Math.max(0, maxTiers - stack.layers);
                      const bayWidthPx = Math.max(78, Math.min(132, Math.round(stack.widthIn * 2.1)));
                      const totalPieces =
                        stack.totalCases * (def?.bottlesPerCase ?? 24);

                      return (
                        <button
                          key={stack.id}
                          type="button"
                          onMouseEnter={() => {
                            setHoveredStack(stack);
                            onHoverStack(stack);
                          }}
                          onMouseLeave={() => {
                            setHoveredStack(null);
                            onHoverStack(null);
                          }}
                          onClick={() => onSelectStack(stack.id)}
                          style={{ width: `${bayWidthPx}px` }}
                          className={`group flex flex-col items-stretch text-left rounded-xl p-1.5 transition-all focus:outline-none cursor-pointer ${
                            isSelected
                              ? 'ring-2 ring-[#1A171A] dark:ring-[#D9F93E] bg-white dark:bg-[#262326] shadow-md scale-[1.01]'
                              : 'hover:bg-white/80 dark:hover:bg-[#262326]/90 hover:shadow-xs'
                          }`}
                        >
                          {/* Top Badges */}
                          <div className="flex items-center justify-between gap-1 mb-1.5 min-h-[18px]">
                            {stack.moveFirst ? (
                              <span className="rounded bg-[#D9F93E] text-[#1A171A] px-1.5 py-0.5 text-[9px] font-display font-bold uppercase tracking-tight">
                                MOVE FIRST
                              </span>
                            ) : (
                              <span className="text-[9px] font-display font-bold text-[#4B5563] dark:text-[#9CA3AF] font-tabular">
                                {stack.id}
                              </span>
                            )}
                            {stack.status === 'pending' && (
                              <span
                                title="Pending Senior Manager approval"
                                className="inline-flex items-center gap-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 px-1 py-0.5 text-[9px] font-display font-bold"
                              >
                                <AlertCircle className="h-2.5 w-2.5" />
                                P
                              </span>
                            )}
                          </div>

                          {/* Vertical Layer Stack + Empty Headroom */}
                          <div className="flex flex-col gap-[3px]">
                            {/* Open vertical headroom slots */}
                            {Array.from({ length: emptyHeadroom }, (_, idx) => (
                              <div
                                key={`empty-${idx}`}
                                className="h-[20px] rounded-[5px] border border-dashed border-slate-300 dark:border-[#332F33] bg-white/50 dark:bg-[#262326]/60 flex items-center justify-center text-[10px] text-[#4B5563] dark:text-[#9CA3AF] group-hover:border-slate-400 transition-colors"
                                title="Open headroom tier (+1 layer available)"
                              >
                                {idx === emptyHeadroom - 1 ? (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] font-display font-semibold">
                                    <Plus className="h-2.5 w-2.5" />
                                    slot
                                  </span>
                                ) : null}
                              </div>
                            ))}

                            {/* Filled Case Tiers */}
                            {Array.from({ length: stack.layers }, (_, i) => {
                              const layerNum = stack.layers - i;
                              const isPartialTop =
                                layerNum === filledLayers && stack.looseCases > 0;
                              const isOccupied = layerNum <= filledLayers;
                              const casesInThisLayer = !isOccupied
                                ? 0
                                : isPartialTop
                                ? stack.looseCases
                                : stack.casesPerLayer;

                              return (
                                <div
                                  key={`tier-${layerNum}`}
                                  className="h-[22px] rounded-[5px] border px-1.5 flex items-center justify-between text-[10px] font-display font-bold font-tabular shadow-2xs transition-transform"
                                  style={
                                    isOccupied
                                      ? {
                                          backgroundColor: fill,
                                          borderColor: def?.borderColor ?? '#334155',
                                          color: def?.textColor ?? '#ffffff',
                                          opacity: isPartialTop ? 0.78 : 1,
                                        }
                                      : {
                                          backgroundColor: 'rgba(148,163,184,0.12)',
                                          borderColor: '#64748b',
                                          color: '#94a3b8',
                                          borderStyle: 'dashed',
                                        }
                                  }
                                  title={`Tier ${layerNum}: ${casesInThisLayer} / ${stack.casesPerLayer} cases`}
                                >
                                  <span>L{layerNum}</span>
                                  <span>{casesInThisLayer}c</span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Floor Datum Plate & Summary */}
                          <div className="mt-2 pt-1.5 border-t-2 border-[#1A171A]/80 dark:border-[#D9F93E]/70">
                            <div className="flex items-center justify-between text-[11px] font-display font-bold text-[#1A171A] dark:text-[#F9FAFB] font-tabular">
                              <span className="truncate">{stack.sku}</span>
                              <span>{stack.totalCases}c</span>
                            </div>
                            <p className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF] font-tabular truncate">
                              {totalPieces.toLocaleString('en-IN')} pcs · {stack.casesAcross}×{stack.casesDeep}
                            </p>
                          </div>
                        </button>
                      );
                    })}

                    {/* End Open Floor Bay Quick Action */}
                    {canModifyFloor && (
                      <button
                        type="button"
                        onClick={onAddStackInZone}
                        className="h-[196px] w-[76px] rounded-xl border-2 border-dashed border-slate-300 dark:border-[#332F33] hover:border-[#1A171A] dark:hover:border-[#D9F93E] bg-white/60 dark:bg-[#262326]/60 hover:bg-white dark:hover:bg-[#262326] flex flex-col items-center justify-center gap-1.5 text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#1A171A] dark:hover:text-[#D9F93E] transition-all shrink-0 cursor-pointer"
                        title="Add new stack in open floor bay"
                      >
                        <Plus className="h-5 w-5" />
                        <span className="text-[10px] font-display font-bold text-center px-1">
                          Open Slot
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Elevation Legend Bar */}
      <div className="rounded-xl bg-white border border-[#E5E7EB] dark:bg-[#262326] dark:border-[#332F33] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-display font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
            <Layers className="h-3.5 w-3.5" />
            Rack Tier Guide:
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-[3px] bg-blue-700 inline-block" />
            Solid Filled Tier
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-[3px] border border-dashed border-slate-400 dark:border-[#332F33] bg-white dark:bg-[#1A171A] inline-block" />
            Open Vertical Headroom (+ slot)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" />
            Hover any bay for live glassmorphic payload preview
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-display font-semibold">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          Click any bay to open full Tier Sheet on right
        </span>
      </div>
    </div>
  );
}
