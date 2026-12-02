'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  LocateFixed,
  Move,
  Pin,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BRAND_HUES,
  getEffectiveStackGrid,
  getSkuFillHsl,
  SKU_MAP,
} from '@/lib/catalogue';
import { formatPlainDate } from '@/lib/dates';
import {
  formatInchesAsFeetInches,
  NON_STOCK_BLOCKS,
  polygonToSvgPoints,
  STOCKABLE_ZONES,
  SVG_VIEWBOX,
} from '@/lib/facility';
import type {
  GhostPlacement,
  PlacementValidation,
  ResizePreview,
  StackComputed,
  ZoneDef,
} from '@/lib/types';

interface WarehouseFloorSvgProps {
  stacks: StackComputed[];
  selectedStackId: string | null;
  matchedStackIds: Set<string> | null;
  canModifyFloor: boolean;
  ghost: GhostPlacement | null;
  ghostValidation: PlacementValidation | null;
  resizePreview: ResizePreview | null;
  onSelectStack: (stackId: string) => void;
  onDoubleClickStack: (stackId: string) => void;
  onMoveGhost: (xIn: number, yIn: number) => void;
  onRotateGhost: () => void;
  onResuggestGhost: () => void;
  onConfirmGhost: () => void;
  onCancelGhost: () => void;
  onHoverStack?: (stack: StackComputed | null) => void;
  hideCaption?: boolean;
  hideHoverTooltip?: boolean;
  maximised?: boolean;
}

interface HoveredTooltipState {
  stack: StackComputed;
  leftPct: number;
  topPct: number;
}

const VIEWBOX_MIN_X = -10;
const VIEWBOX_MIN_Y = -24;
const VIEWBOX_W = 412;
const VIEWBOX_H = 336;

const ZONE_HEADERS: Record<
  ZoneDef['id'],
  { text: string; x: number; y: number; anchor: 'start' | 'middle' }
> = {
  A: { text: 'A · Main hall · 16 × 25 ft', x: 0, y: -4.5, anchor: 'start' },
  B: { text: 'B · Upper corridor · 15 × 6 ft', x: 290, y: 49.5, anchor: 'start' },
  C: { text: 'C · Lower corridor · 12 × 3 ft', x: 193, y: 159.5, anchor: 'start' },
  D: { text: 'D · Bay 1 · 4 × 8 ft', x: 258, y: 266.5, anchor: 'middle' },
  E: { text: 'E · Bay 2 · 4 × 8 ft', x: 312, y: 266.5, anchor: 'middle' },
};

export function WarehouseFloorSvg({
  stacks,
  selectedStackId,
  matchedStackIds,
  canModifyFloor,
  ghost,
  ghostValidation,
  resizePreview,
  onSelectStack,
  onDoubleClickStack,
  onMoveGhost,
  onRotateGhost,
  onResuggestGhost,
  onConfirmGhost,
  onCancelGhost,
  onHoverStack,
  hideCaption = false,
  hideHoverTooltip = false,
  maximised = false,
}: WarehouseFloorSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hovered, setHovered] = useState<HoveredTooltipState | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideTooltip = useCallback(() => {
    if (isPinned) return;
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setHovered(null);
      onHoverStack?.(null);
      hideTimerRef.current = null;
    }, 150);
  }, [isPinned, clearHideTimer, onHoverStack]);

  // Unpin and close tooltip when clicking empty space outside the pinned tooltip card
  useEffect(() => {
    if (!isPinned) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (tooltipRef.current && target && tooltipRef.current.contains(target)) {
        return;
      }
      setIsPinned(false);
      setHovered(null);
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
    };
  }, [isPinned]);

  useEffect(() => {
    return () => clearHideTimer();
  }, [clearHideTimer]);

  const totalCases = useMemo(
    () => stacks.reduce((sum, s) => sum + s.totalCases, 0),
    [stacks]
  );

  const ghostSkuDef = ghost ? SKU_MAP[ghost.sku] : null;
  const ghostGrid = useMemo(() => {
    if (!ghost || !ghostSkuDef) return null;
    return getEffectiveStackGrid(
      ghostSkuDef,
      ghost.casesAcross,
      ghost.casesDeep,
      ghost.rotated
    );
  }, [ghost, ghostSkuDef]);

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }, []);

  const clampGhostCoords = useCallback(
    (x: number, y: number, w: number, d: number) => {
      const snappedX = Math.round(x);
      const snappedY = Math.round(y);
      return {
        xIn: Math.max(-6, Math.min(390 - Math.ceil(w), snappedX)),
        yIn: Math.max(-6, Math.min(304 - Math.ceil(d), snappedY)),
      };
    },
    []
  );

  const handleGhostPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!ghost || e.button !== 0) return;
    e.stopPropagation();
    const pt = clientToSvg(e.clientX, e.clientY);
    dragOffsetRef.current = {
      dx: pt.x - ghost.xIn,
      dy: pt.y - ghost.yIn,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setHovered(null);
  };

  const handleGhostPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!ghost || !ghostGrid || !dragOffsetRef.current) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    const { xIn, yIn } = clampGhostCoords(
      pt.x - dragOffsetRef.current.dx,
      pt.y - dragOffsetRef.current.dy,
      ghostGrid.widthIn,
      ghostGrid.depthIn
    );
    if (xIn !== ghost.xIn || yIn !== ghost.yIn) {
      onMoveGhost(xIn, yIn);
    }
  };

  const handleGhostLostCapture = () => {
    dragOffsetRef.current = null;
    setIsDragging(false);
    if (ghost && ghostValidation) {
      setLiveAnnouncement(
        `Ghost moved to ${ghost.xIn} inches by ${ghost.yIn} inches. ${
          ghostValidation.valid
            ? `Valid inside Zone ${ghostValidation.zoneId}.`
            : ghostValidation.reason ?? 'Invalid placement.'
        }`
      );
    }
  };

  const handleGhostKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (!ghost || !ghostGrid) return;
    const step = e.shiftKey ? 12 : 1;
    let dx = 0;
    let dy = 0;

    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      onRotateGhost();
      setLiveAnnouncement('Rotated ghost stack 90 degrees.');
      return;
    } else if (e.key === 'Enter' && ghostValidation?.valid) {
      e.preventDefault();
      onConfirmGhost();
      return;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancelGhost();
      return;
    } else {
      return;
    }

    e.preventDefault();
    const { xIn, yIn } = clampGhostCoords(
      ghost.xIn + dx,
      ghost.yIn + dy,
      ghostGrid.widthIn,
      ghostGrid.depthIn
    );
    onMoveGhost(xIn, yIn);
    setLiveAnnouncement(`Moved to ${xIn} inches by ${yIn} inches.`);
  };

  const showStackTooltip = (stack: StackComputed) => {
    onHoverStack?.(stack);
    if (hideHoverTooltip || maximised) return;
    const centerX = stack.xIn + stack.widthIn / 2;
    const topY = stack.yIn;
    const leftPct = ((centerX - VIEWBOX_MIN_X) / VIEWBOX_W) * 100;
    const topPct = ((topY - VIEWBOX_MIN_Y) / VIEWBOX_H) * 100;
    setHovered({
      stack,
      leftPct: Math.max(14, Math.min(86, leftPct)),
      topPct: Math.max(12, Math.min(88, topPct)),
    });
  };

  return (
    <div
      className={
        maximised
          ? 'w-full h-full flex-1 min-h-0 flex flex-col gap-2'
          : 'flex flex-col gap-2.5'
      }
    >
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Interactive Ghost Placement Bar (visible during Add / Move) */}
      {ghost && ghostGrid && ghostValidation && (
        <div
          className={`rounded-[28px] glass-surface px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
            ghostValidation.valid
              ? 'ring-1 ring-emerald-500/40 text-[#1A171A] dark:text-[#F9FAFB]'
              : 'ring-1 ring-rose-500/45 text-[#1A171A] dark:text-[#F9FAFB]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold text-white ${
                ghostValidation.valid ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              <Move className="h-3 w-3" aria-hidden="true" />
              {ghost.mode === 'add' ? 'Placing New Stack' : `Moving ${ghost.editingStackId}`}
            </span>
            <span className="font-mono font-semibold">
              {ghost.sku} · {ghostGrid.widthIn}&quot;×{ghostGrid.depthIn}&quot; (
              {ghost.rotated ? '90°' : '0°'})
            </span>
            <span className="font-mono text-slate-700">
              Pos: ({ghost.xIn}&quot;, {ghost.yIn}&quot;) [{formatInchesAsFeetInches(ghost.xIn)},{' '}
              {formatInchesAsFeetInches(ghost.yIn)}]
            </span>
            <span className="font-semibold">
              {ghostValidation.valid
                ? `Valid · Zone ${ghostValidation.zoneId}`
                : ghostValidation.reason}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onRotateGhost}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rotate 90° ({ghost.rotated ? '90°' : '0°'})</span>
            </button>
            <button
              type="button"
              onClick={onResuggestGhost}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              title="Auto-suggest open spot behind/below same SKU with 3-inch gap"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span>Auto-Spot</span>
            </button>
            <button
              type="button"
              disabled={!ghostValidation.valid}
              onClick={onConfirmGhost}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ghost.mode === 'add' ? 'Confirm Place' : 'Save Position'}</span>
            </button>
            <button
              type="button"
              onClick={onCancelGhost}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* To-Scale Reference Floor Map */}
      <div
        className={`relative w-full rounded-2xl border border-[#E5E7EB] dark:border-[#332F33] bg-[#faf8f5] dark:bg-[#262326] shadow-xs overflow-hidden transition-colors ${
          maximised
            ? 'h-full flex-1 min-h-0 flex flex-col p-1.5 sm:p-2'
            : 'px-2 pt-3 pb-2 sm:px-4 sm:pt-4 sm:pb-3'
        }`}
      >
        {!hideCaption && !maximised && (
          <p className="mb-2 text-center font-display text-xs sm:text-sm font-medium text-stone-800 dark:text-[#F9FAFB] tracking-tight">
            Warehouse floor map: top view, to scale (1 ft = 12 units), demo stock of{' '}
            {totalCases.toLocaleString()} cases in {stacks.length} piles
          </p>
        )}

        <div
          className={`relative w-full touch-pan-x touch-pan-y bg-[#faf8f5] dark:border dark:border-[#332F33] ${
            maximised
              ? 'h-full flex-1 min-h-0 overflow-hidden rounded-xl'
              : 'overflow-x-auto rounded-2xl p-1'
          }`}
          onPointerLeave={() => {
            if (!isPinned) scheduleHideTooltip();
          }}
        >
          <svg
            ref={svgRef}
            viewBox={SVG_VIEWBOX}
            preserveAspectRatio={maximised ? 'none' : 'xMidYMid meet'}
            width={maximised ? '100%' : undefined}
            height={maximised ? '100%' : undefined}
            className={
              maximised
                ? 'w-full h-full block'
                : 'block w-full min-w-[600px] md:min-w-0 max-h-[72dvh] h-auto'
            }
            role="img"
            aria-label="To-scale warehouse floor map showing stockable zones A through E, non-stock blocks, and beverage pallet stacks"
          >
            <defs>
              {/* Crisp 45-degree diagonal hatch matching reference floor map */}
              <pattern
                id="stockable-hatch"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill="#faf8f5" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="#ddd9d0"
                  strokeWidth="0.9"
                />
              </pattern>

              <filter id="ghost-valid-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#10b981" floodOpacity="0.85" />
              </filter>

              <filter id="ghost-invalid-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#ef4444" floodOpacity="0.9" />
              </filter>
            </defs>

            {/* Stockable Zones (A-E) with diagonal hatched floor */}
            <g>
              {STOCKABLE_ZONES.map((zone) => (
                <polygon
                  key={zone.id}
                  points={polygonToSvgPoints(zone.polygonIn)}
                  fill="url(#stockable-hatch)"
                  stroke="#292524"
                  strokeWidth="0.9"
                />
              ))}
            </g>

            {/* Solid Grey "Other use" Non-Stock Blocks */}
            <g>
              {NON_STOCK_BLOCKS.map((blk) => (
                <g key={blk.id}>
                  <rect
                    x={blk.xIn}
                    y={blk.yIn}
                    width={blk.wIn}
                    height={blk.hIn}
                    fill="#c6c5bf"
                    stroke="#292524"
                    strokeWidth="0.9"
                  />
                  <text
                    x={blk.xIn + blk.wIn / 2}
                    y={blk.yIn + blk.hIn / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="4.6"
                    fontWeight="500"
                    fill="#57534e"
                    pointerEvents="none"
                  >
                    Other use
                  </text>
                </g>
              ))}
            </g>

            {/* Active Stacks (render previewing stack last so its glow & border appear on top) */}
            <g>
              {[...stacks]
                .sort((a, b) => {
                  const aResizing = resizePreview?.stackId === a.id ? 1 : 0;
                  const bResizing = resizePreview?.stackId === b.id ? 1 : 0;
                  return aResizing - bResizing;
                })
                .map((stack) => {
                const isBeingMoved =
                  ghost?.mode === 'move' && ghost.editingStackId === stack.id;
                if (isBeingMoved) return null;

                const activeResize =
                  resizePreview && resizePreview.stackId === stack.id
                    ? resizePreview
                    : null;

                const effectiveAcross = activeResize
                  ? activeResize.casesAcross
                  : stack.casesAcross;
                const effectiveDeep = activeResize
                  ? activeResize.casesDeep
                  : stack.casesDeep;
                const effectiveLayers = activeResize
                  ? activeResize.layers
                  : stack.layers;
                const effectiveTotalCases = activeResize
                  ? activeResize.totalCases
                  : stack.totalCases;
                const effectiveWidth = activeResize
                  ? activeResize.widthIn
                  : stack.widthIn;
                const effectiveDepth = activeResize
                  ? activeResize.depthIn
                  : stack.depthIn;
                const effectiveLoose = activeResize ? 0 : stack.looseCases;

                const skuDef = SKU_MAP[stack.sku];
                const isPending = stack.status === 'pending';
                const isPendingDelete =
                  !activeResize &&
                  isPending &&
                  (stack.pendingAction === 'delete' || stack.totalCases <= 0);
                const fillColor = skuDef ? getSkuFillHsl(skuDef) : '#64748b';
                const textColor = skuDef?.textColor ?? '#ffffff';
                const borderColor = activeResize
                  ? activeResize.valid
                    ? '#059669'
                    : '#dc2626'
                  : isPending
                    ? '#d97706'
                    : (skuDef?.borderColor ?? '#1e293b');
                const isSelected = selectedStackId === stack.id;
                const isDimmed =
                  matchedStackIds !== null && !matchedStackIds.has(stack.id);
                const isMatchedHighlight =
                  matchedStackIds !== null && matchedStackIds.has(stack.id);

                const { cols, rows, caseW, caseD } = skuDef
                  ? getEffectiveStackGrid(
                      skuDef,
                      effectiveAcross,
                      effectiveDeep,
                      stack.rotated
                    )
                  : {
                      cols: effectiveAcross,
                      rows: effectiveDeep,
                      caseW: 12,
                      caseD: 12,
                    };

                const cx = stack.xIn + effectiveWidth / 2;
                const cy = stack.yIn + effectiveDepth / 2;
                const showSkuAndLayer = effectiveDepth >= 27;
                const layerText =
                  effectiveLoose > 0
                    ? `${stack.fullLayers}h + ${effectiveLoose}`
                    : `${effectiveLayers} high`;

                return (
                  <g
                    key={stack.id}
                    opacity={isDimmed ? 0.22 : 1}
                    filter={
                      activeResize
                        ? activeResize.valid
                          ? 'url(#ghost-valid-glow)'
                          : 'url(#ghost-invalid-glow)'
                        : undefined
                    }
                    className="cursor-pointer transition-opacity duration-150"
                    tabIndex={0}
                    role="button"
                    aria-label={`Pile ${stack.id}, ${stack.sku}, ${effectiveTotalCases} cases, ${layerText}${
                      stack.moveFirst ? ', MOVE FIRST' : ''
                    }. Press Enter to inspect.`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectStack(stack.id);
                    }}
                    onDoubleClick={(e) => {
                      if (!canModifyFloor) return;
                      e.stopPropagation();
                      clearHideTimer();
                      setIsPinned(false);
                      setHovered(null);
                      onDoubleClickStack(stack.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectStack(stack.id);
                      }
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch' && !isPinned) {
                        clearHideTimer();
                        showStackTooltip(stack);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'touch' && !isPinned) {
                        scheduleHideTooltip();
                      }
                    }}
                    onFocus={() => {
                      if (!isPinned) {
                        clearHideTimer();
                        showStackTooltip(stack);
                      }
                    }}
                    onBlur={() => {
                      if (!isPinned) scheduleHideTooltip();
                    }}
                  >
                    {/* Matched Filter Halo, Selection Ring, or Live Resize Ring */}
                    {(activeResize || isSelected || isMatchedHighlight) && (
                      <rect
                        x={stack.xIn - 1.5}
                        y={stack.yIn - 1.5}
                        width={effectiveWidth + 3}
                        height={effectiveDepth + 3}
                        fill="none"
                        stroke={
                          activeResize
                            ? activeResize.valid
                              ? '#10b981'
                              : '#ef4444'
                            : isSelected
                              ? '#0f172a'
                              : stack.moveFirst
                                ? '#f59e0b'
                                : '#2563eb'
                        }
                        strokeWidth={activeResize || isSelected ? '1.5' : '1.3'}
                        strokeDasharray={
                          activeResize || (isMatchedHighlight && !isSelected)
                            ? '3 1.5'
                            : undefined
                        }
                      />
                    )}

                    {/* Main Stack Body */}
                    <rect
                      x={stack.xIn}
                      y={stack.yIn}
                      width={effectiveWidth}
                      height={effectiveDepth}
                      fill={fillColor}
                      fillOpacity={
                        isPendingDelete ? 0.35 : activeResize ? 0.86 : 1
                      }
                      stroke={borderColor}
                      strokeWidth={activeResize || isPending ? '1.6' : '0.7'}
                      strokeDasharray={
                        activeResize || isPending ? '3 1.2' : undefined
                      }
                    />

                    {/* Subtle Internal Case Grid Lines */}
                    <g pointerEvents="none" opacity="0.26">
                      {Array.from({ length: cols - 1 }, (_, i) => {
                        const gx = stack.xIn + (i + 1) * caseW;
                        return (
                          <line
                            key={`vx-${i}`}
                            x1={gx}
                            y1={stack.yIn}
                            x2={gx}
                            y2={stack.yIn + effectiveDepth}
                            stroke={textColor}
                            strokeWidth="0.35"
                          />
                        );
                      })}
                      {Array.from({ length: rows - 1 }, (_, j) => {
                        const gy = stack.yIn + (j + 1) * caseD;
                        return (
                          <line
                            key={`hy-${j}`}
                            x1={stack.xIn}
                            y1={gy}
                            x2={stack.xIn + effectiveWidth}
                            y2={gy}
                            stroke={textColor}
                            strokeWidth="0.35"
                          />
                        );
                      })}
                    </g>

                    {/* Partial Layer Corner Indicator */}
                    {effectiveLoose > 0 && (
                      <polygon
                        points={`${stack.xIn + effectiveWidth - 4.5},${stack.yIn} ${
                          stack.xIn + effectiveWidth
                        },${stack.yIn} ${stack.xIn + effectiveWidth},${stack.yIn + 4.5}`}
                        fill="#ffffff"
                        fillOpacity="0.88"
                        pointerEvents="none"
                      />
                    )}

                    {/* Simplified Stack Label: Total Case Count + SKU Code Only */}
                    {showSkuAndLayer ? (
                      <>
                        <text
                          x={cx}
                          y={cy - 2.3}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="6.4"
                          fontWeight="700"
                          fill={textColor}
                          pointerEvents="none"
                        >
                          {effectiveTotalCases}
                        </text>
                        <text
                          x={cx}
                          y={cy + 3.6}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="3.4"
                          fontWeight="600"
                          fill={textColor}
                          fillOpacity="0.94"
                          pointerEvents="none"
                        >
                          {stack.sku}
                        </text>
                      </>
                    ) : (
                      <>
                        <text
                          x={cx}
                          y={cy - 1.6}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="5.4"
                          fontWeight="700"
                          fill={textColor}
                          pointerEvents="none"
                        >
                          {effectiveTotalCases}
                        </text>
                        <text
                          x={cx}
                          y={cy + 3.1}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="2.8"
                          fontWeight="600"
                          fill={textColor}
                          fillOpacity="0.92"
                          pointerEvents="none"
                        >
                          {stack.sku}
                        </text>
                      </>
                    )}

                    {/* Compact MOVE FIRST FIFO Badge */}
                    {stack.moveFirst && (
                      <g pointerEvents="none">
                        <rect
                          x={stack.xIn + 1}
                          y={stack.yIn + 1}
                          width="21"
                          height="4.4"
                          rx="1"
                          fill="#f59e0b"
                          stroke="#78350f"
                          strokeWidth="0.35"
                        />
                        <text
                          x={stack.xIn + 11.5}
                          y={stack.yIn + 3.4}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="2.7"
                          fontWeight="900"
                          fill="#0f172a"
                          letterSpacing="0.15"
                        >
                          MOVE FIRST
                        </text>
                      </g>
                    )}

                    {/* Live Resize Preview or Amber PENDING Badge */}
                    {activeResize ? (
                      <g pointerEvents="none">
                        <rect
                          x={stack.xIn + effectiveWidth - 20.5}
                          y={stack.yIn + 1}
                          width="19.5"
                          height="4.4"
                          rx="1"
                          fill={activeResize.valid ? '#d1fae5' : '#fee2e2'}
                          stroke={activeResize.valid ? '#059669' : '#dc2626'}
                          strokeWidth="0.45"
                        />
                        <text
                          x={stack.xIn + effectiveWidth - 10.75}
                          y={stack.yIn + 3.4}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="2.5"
                          fontWeight="900"
                          fill={activeResize.valid ? '#065f46' : '#991b1b'}
                          letterSpacing="0.15"
                        >
                          {activeResize.valid ? 'RESIZE OK' : 'INVALID'}
                        </text>
                      </g>
                    ) : (
                      isPending && (
                        <g pointerEvents="none">
                          <rect
                            x={stack.xIn + effectiveWidth - 18.5}
                            y={stack.yIn + 1}
                            width="17.5"
                            height="4.4"
                            rx="1"
                            fill="#fef3c7"
                            stroke="#d97706"
                            strokeWidth="0.45"
                          />
                          <text
                            x={stack.xIn + effectiveWidth - 9.75}
                            y={stack.yIn + 3.4}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize="2.6"
                            fontWeight="900"
                            fill="#92400e"
                            letterSpacing="0.15"
                          >
                            {isPendingDelete ? 'DEL PEND' : 'PENDING'}
                          </text>
                        </g>
                      )
                    )}
                  </g>
                );
              })}
            </g>

            {/* Zone Labels matching reference floor map */}
            <g pointerEvents="none">
              {STOCKABLE_ZONES.map((zone) => {
                const hdr = ZONE_HEADERS[zone.id];
                return (
                  <text
                    key={`hdr-${zone.id}`}
                    x={hdr.x}
                    y={hdr.y}
                    textAnchor={hdr.anchor}
                    fontSize="5.2"
                    fontWeight="700"
                    fill="#1c1917"
                    stroke="#faf8f5"
                    strokeWidth="2"
                    paintOrder="stroke"
                  >
                    {hdr.text}
                  </text>
                );
              })}
            </g>

            {/* Brand & Floor Legend (bottom-right matching reference image) */}
            <g transform="translate(284, 274)" pointerEvents="none">
              {/* Left Column */}
              <g transform="translate(0, 0)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill={`hsl(${BRAND_HUES.Aquafina} 74% 34%)`}
                  stroke="#1c1917"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Aquafina
                </text>
              </g>
              <g transform="translate(0, 8.2)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill={`hsl(${BRAND_HUES.Pepsi} 74% 34%)`}
                  stroke="#1c1917"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Pepsi
                </text>
              </g>
              <g transform="translate(0, 16.4)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill={`hsl(${BRAND_HUES['7up']} 74% 34%)`}
                  stroke="#1c1917"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  7up
                </text>
              </g>
              <g transform="translate(0, 24.6)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill={`hsl(${BRAND_HUES.Mirinda} 74% 38%)`}
                  stroke="#1c1917"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Mirinda
                </text>
              </g>

              {/* Right Column */}
              <g transform="translate(46, 0)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill={`hsl(${BRAND_HUES['Mountain Dew']} 74% 36%)`}
                  stroke="#1c1917"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Mountain Dew
                </text>
              </g>
              <g transform="translate(46, 8.2)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill="#c6c5bf"
                  stroke="#292524"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Other use (no stock)
                </text>
              </g>
              <g transform="translate(46, 16.4)">
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="4.2"
                  fill="url(#stockable-hatch)"
                  stroke="#a8a29e"
                  strokeWidth="0.45"
                />
                <text x="12.5" y="3.3" fontSize="4.6" fill="#1c1917">
                  Stockable floor
                </text>
              </g>
            </g>

            {/* See-Through Draggable Ghost Preview */}
            {ghost && ghostGrid && ghostValidation && (
              <g
                className={`ghost-drag-handle ${isDragging ? 'is-dragging' : ''}`}
                tabIndex={0}
                role="button"
                aria-label={`Ghost stack placement handle for ${ghost.sku} at ${ghost.xIn} inches by ${ghost.yIn} inches. Use arrow keys to move 1 inch, Shift plus arrow keys to move 12 inches, R to rotate 90 degrees, Enter to confirm.`}
                filter={
                  ghostValidation.valid
                    ? 'url(#ghost-valid-glow)'
                    : 'url(#ghost-invalid-glow)'
                }
                onPointerDown={handleGhostPointerDown}
                onPointerMove={handleGhostPointerMove}
                onLostPointerCapture={handleGhostLostCapture}
                onKeyDown={handleGhostKeyDown}
              >
                <rect
                  x={ghost.xIn}
                  y={ghost.yIn}
                  width={ghostGrid.widthIn}
                  height={ghostGrid.depthIn}
                  rx="1.2"
                  fill={ghostValidation.valid ? '#10b981' : '#ef4444'}
                  fillOpacity="0.45"
                  stroke={ghostValidation.valid ? '#047857' : '#b91c1c'}
                  strokeWidth="1.4"
                  strokeDasharray="3 1.5"
                />

                {/* Ghost Case Grid Preview using rotated cols/rows & cell dimensions */}
                <g pointerEvents="none" opacity="0.55">
                  {Array.from({ length: ghostGrid.cols - 1 }, (_, i) => (
                    <line
                      key={`gvx-${i}`}
                      x1={ghost.xIn + (i + 1) * ghostGrid.caseW}
                      y1={ghost.yIn}
                      x2={ghost.xIn + (i + 1) * ghostGrid.caseW}
                      y2={ghost.yIn + ghostGrid.depthIn}
                      stroke="#ffffff"
                      strokeWidth="0.5"
                    />
                  ))}
                  {Array.from({ length: ghostGrid.rows - 1 }, (_, j) => (
                    <line
                      key={`ghy-${j}`}
                      x1={ghost.xIn}
                      y1={ghost.yIn + (j + 1) * ghostGrid.caseD}
                      x2={ghost.xIn + ghostGrid.widthIn}
                      y2={ghost.yIn + (j + 1) * ghostGrid.caseD}
                      stroke="#ffffff"
                      strokeWidth="0.5"
                    />
                  ))}
                </g>

                <text
                  x={ghost.xIn + ghostGrid.widthIn / 2}
                  y={ghost.yIn + ghostGrid.depthIn / 2 - 2.4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="4.8"
                  fontWeight="900"
                  fill="#0f172a"
                  pointerEvents="none"
                >
                  {ghost.sku} ({ghost.rotated ? '90°' : '0°'})
                </text>
                <text
                  x={ghost.xIn + ghostGrid.widthIn / 2}
                  y={ghost.yIn + ghostGrid.depthIn / 2 + 3.4}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="3.6"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill="#0f172a"
                  pointerEvents="none"
                >
                  {ghostGrid.widthIn}&quot;×{ghostGrid.depthIn}&quot; · {ghostValidation.valid ? 'VALID' : 'INVALID'}
                </text>
              </g>
            )}
          </svg>

          {/* Desktop Hover / Focus Tooltip (150ms hover bridge + double-click to pin) */}
          {hovered && !ghost && !hideHoverTooltip && !maximised && (
            <div
              ref={tooltipRef}
              role="tooltip"
              style={{
                left: `${hovered.leftPct}%`,
                top: `${hovered.topPct}%`,
              }}
              onPointerEnter={() => clearHideTimer()}
              onPointerLeave={() => {
                if (!isPinned) scheduleHideTooltip();
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                clearHideTimer();
                setIsPinned(true);
              }}
              onClick={(e) => e.stopPropagation()}
              className={`pointer-events-auto absolute z-20 hidden md:block w-72 -translate-x-1/2 rounded-[28px] glass-surface p-4 text-xs text-[#1A171A] dark:text-[#F9FAFB] select-none ${
                isPinned
                  ? 'ring-2 ring-[#D9F93E]'
                  : ''
              } ${
                hovered.topPct < 38
                  ? 'translate-y-4'
                  : '-translate-y-[calc(100%+8px)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/30 dark:border-white/15 pb-2 mb-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-tabular font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                    {hovered.stack.id}
                  </span>
                  <span className="text-[#4B5563] dark:text-[#9CA3AF]">·</span>
                  <span className="font-display font-bold text-[#1A171A] dark:text-[#D9F93E] truncate">
                    {hovered.stack.sku}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isPinned && (
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#1A171A] px-2 py-0.5 text-xs font-bold text-[#D9F93E]">
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      Pinned
                    </span>
                  )}
                  {hovered.stack.status === 'pending' && (
                    <span className="rounded-lg bg-amber-200 px-2 py-0.5 text-xs font-black text-amber-950">
                      PENDING
                    </span>
                  )}
                  {hovered.stack.moveFirst && (
                    <span className="rounded-lg bg-[#D9F93E] px-2 py-0.5 text-xs font-black text-[#1A171A]">
                      MOVE FIRST
                    </span>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                <dt className="text-[#4B5563] dark:text-[#9CA3AF]">Total Cases:</dt>
                <dd className="font-tabular font-bold text-right text-[#1A171A] dark:text-[#F9FAFB]">
                  {hovered.stack.totalCases} cases
                </dd>

                <dt className="text-[#4B5563] dark:text-[#9CA3AF]">Layers:</dt>
                <dd className="font-tabular text-right text-[#1A171A] dark:text-[#F9FAFB]">
                  {hovered.stack.fullLayers} full
                  {hovered.stack.looseCases > 0 ? ` + ${hovered.stack.looseCases} loose` : ''}
                </dd>

                <dt className="text-[#4B5563] dark:text-[#9CA3AF]">Received:</dt>
                <dd className="font-tabular text-right text-[#1A171A] dark:text-[#F9FAFB]">
                  {formatPlainDate(hovered.stack.receivedDate)}
                </dd>

                <dt className="text-[#4B5563] dark:text-[#9CA3AF]">Mfg Date:</dt>
                <dd className="font-tabular text-right text-[#1A171A] dark:text-[#F9FAFB]">
                  {formatPlainDate(hovered.stack.mfgDate)}
                </dd>

                <dt className="text-[#4B5563] dark:text-[#9CA3AF]">Expiry Date:</dt>
                <dd className="font-tabular text-right font-semibold text-amber-700 dark:text-amber-300">
                  {formatPlainDate(hovered.stack.expiryDate)}
                </dd>
              </dl>

              <div className="mt-2.5 border-t border-white/30 dark:border-white/15 pt-1.5 text-xs text-[#4B5563] dark:text-[#9CA3AF] flex items-center justify-between gap-2">
                <span>
                  Zone {hovered.stack.zoneId ?? '?'} · ({hovered.stack.xIn}&quot;, {hovered.stack.yIn}&quot;)
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#1A171A] dark:text-[#D9F93E]">
                  <LocateFixed className="h-3 w-3" aria-hidden="true" />
                  {isPinned ? 'Click out to unpin' : 'Dbl-click to pin'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
