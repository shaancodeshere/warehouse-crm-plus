import { getStackFootprint, SKU_MAP } from './catalogue';
import { comparePlainDates } from './dates';
import { findContainingZone, TOTAL_STOCKABLE_SQ_IN } from './facility';
import type { StackComputed, WarehouseStack, ZoneDef } from './types';

/**
 * Computes FIFO order per SKU (earliest Expiry Date, tie-broken by earliest
 * Manufacturing Date, earliest Warehouse Received Date, then Pile ID) and
 * enriches each stack with footprint, zone, and layer breakdown.
 */
export function computeStacksFifo(stacks: WarehouseStack[]): StackComputed[] {
  const bySku = new Map<string, WarehouseStack[]>();
  for (const stack of stacks) {
    if (stack.totalCases <= 0) continue;
    const list = bySku.get(stack.sku) ?? [];
    list.push(stack);
    bySku.set(stack.sku, list);
  }

  const rankById = new Map<string, number>();

  for (const list of bySku.values()) {
    const sorted = [...list].sort((a, b) => {
      const expCmp = comparePlainDates(a.expiryDate, b.expiryDate);
      if (expCmp !== 0) return expCmp;
      const mfgCmp = comparePlainDates(a.mfgDate, b.mfgDate);
      if (mfgCmp !== 0) return mfgCmp;
      const recCmp = comparePlainDates(a.receivedDate, b.receivedDate);
      if (recCmp !== 0) return recCmp;
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

    sorted.forEach((s, idx) => {
      rankById.set(s.id, idx + 1);
    });
  }

  return stacks.map((stack) => {
    const skuDef = SKU_MAP[stack.sku];
    const { widthIn, depthIn } = skuDef
      ? getStackFootprint(
          skuDef,
          stack.casesAcross,
          stack.casesDeep,
          stack.rotated
        )
      : { widthIn: 12, depthIn: 12 };

    const casesPerLayer = Math.max(1, stack.casesAcross * stack.casesDeep);
    const fullLayers = Math.floor(stack.totalCases / casesPerLayer);
    const looseCases = stack.totalCases % casesPerLayer;
    const fifoRank = rankById.get(stack.id) ?? 1;
    const zoneId = findContainingZone(stack.xIn, stack.yIn, widthIn, depthIn);

    return {
      ...stack,
      widthIn,
      depthIn,
      zoneId,
      casesPerLayer,
      fullLayers,
      looseCases,
      moveFirst: fifoRank === 1,
      fifoRank,
      areaSqIn: widthIn * depthIn,
    };
  });
}

export interface FloorSummary {
  totalCases: number;
  totalStacks: number;
  occupiedSqFt: number;
  coveragePct: number;
  activeSkuCount: number;
  zoneCoverage: Record<ZoneDef['id'], { stacks: number; cases: number; sqFt: number }>;
}

export function computeFloorSummary(computed: StackComputed[]): FloorSummary {
  const zoneCoverage: FloorSummary['zoneCoverage'] = {
    A: { stacks: 0, cases: 0, sqFt: 0 },
    B: { stacks: 0, cases: 0, sqFt: 0 },
    C: { stacks: 0, cases: 0, sqFt: 0 },
    D: { stacks: 0, cases: 0, sqFt: 0 },
    E: { stacks: 0, cases: 0, sqFt: 0 },
  };

  let totalCases = 0;
  let totalAreaSqIn = 0;
  const activeSkus = new Set<string>();

  for (const s of computed) {
    totalCases += s.totalCases;
    totalAreaSqIn += s.areaSqIn;
    activeSkus.add(s.sku);
    if (s.zoneId) {
      zoneCoverage[s.zoneId].stacks += 1;
      zoneCoverage[s.zoneId].cases += s.totalCases;
      zoneCoverage[s.zoneId].sqFt += s.areaSqIn / 144;
    }
  }

  return {
    totalCases,
    totalStacks: computed.length,
    occupiedSqFt: totalAreaSqIn / 144,
    coveragePct: (totalAreaSqIn / TOTAL_STOCKABLE_SQ_IN) * 100,
    activeSkuCount: activeSkus.size,
    zoneCoverage,
  };
}

export function getNextPileId(stacks: WarehouseStack[]): string {
  let maxNum = 0;
  for (const s of stacks) {
    const match = /^P-(\d+)$/i.exec(s.id);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `P-${String(maxNum + 1).padStart(2, '0')}`;
}
