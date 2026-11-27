import { getStackFootprint, SKU_MAP } from './catalogue';
import type {
  NonStockBlock,
  PlacementValidation,
  Point,
  WarehouseStack,
  ZoneDef,
} from './types';

export const INCHES_PER_FOOT = 12;
export const SVG_VIEWBOX = '-10 -24 412 336';
export const TOTAL_STOCKABLE_SQ_FT = 561;
export const TOTAL_STOCKABLE_SQ_IN = TOTAL_STOCKABLE_SQ_FT * 144;
export const POLYGON_INSET_IN = 0.05;
export const AUTO_SUGGEST_GAP_IN = 3;

function ftToInPoints(pts: [number, number][]): Point[] {
  return pts.map(([x, y]) => ({
    x: x * INCHES_PER_FOOT,
    y: y * INCHES_PER_FOOT,
  }));
}

export const STOCKABLE_ZONES: ZoneDef[] = [
  {
    id: 'A',
    name: 'Zone A',
    subtitle: 'Main Hall (371 sq ft)',
    polygonFt: [
      [0, 0],
      [7, 0],
      [7, 6.5],
      [10.5, 6.5],
      [10.5, 2.5],
      [13, 2.5],
      [13, 0],
      [16, 0],
      [16, 25],
      [0, 25],
    ],
    polygonIn: ftToInPoints([
      [0, 0],
      [7, 0],
      [7, 6.5],
      [10.5, 6.5],
      [10.5, 2.5],
      [13, 2.5],
      [13, 0],
      [16, 0],
      [16, 25],
      [0, 25],
    ]),
    areaSqFt: 371,
    labelPosIn: { x: 8 * 12, y: 12.5 * 12 },
  },
  {
    id: 'B',
    name: 'Zone B',
    subtitle: 'Upper Corridor (90 sq ft)',
    polygonFt: [
      [16, 4.5],
      [31, 4.5],
      [31, 10.5],
      [16, 10.5],
    ],
    polygonIn: ftToInPoints([
      [16, 4.5],
      [31, 4.5],
      [31, 10.5],
      [16, 10.5],
    ]),
    areaSqFt: 90,
    labelPosIn: { x: 23.5 * 12, y: 7.5 * 12 },
  },
  {
    id: 'C',
    name: 'Zone C',
    subtitle: 'Lower Corridor (36 sq ft)',
    polygonFt: [
      [16, 10.5],
      [28, 10.5],
      [28, 13.5],
      [16, 13.5],
    ],
    polygonIn: ftToInPoints([
      [16, 10.5],
      [28, 10.5],
      [28, 13.5],
      [16, 13.5],
    ]),
    areaSqFt: 36,
    labelPosIn: { x: 22 * 12, y: 12 * 12 },
  },
  {
    id: 'D',
    name: 'Zone D',
    subtitle: 'Bay 1 (32 sq ft)',
    polygonFt: [
      [19.5, 13.5],
      [23.5, 13.5],
      [23.5, 21.5],
      [19.5, 21.5],
    ],
    polygonIn: ftToInPoints([
      [19.5, 13.5],
      [23.5, 13.5],
      [23.5, 21.5],
      [19.5, 21.5],
    ]),
    areaSqFt: 32,
    labelPosIn: { x: 21.5 * 12, y: 17.5 * 12 },
  },
  {
    id: 'E',
    name: 'Zone E',
    subtitle: 'Bay 2 (32 sq ft)',
    polygonFt: [
      [24, 13.5],
      [28, 13.5],
      [28, 21.5],
      [24, 21.5],
    ],
    polygonIn: ftToInPoints([
      [24, 13.5],
      [28, 13.5],
      [28, 21.5],
      [24, 21.5],
    ]),
    areaSqFt: 32,
    labelPosIn: { x: 26 * 12, y: 17.5 * 12 },
  },
];

export const NON_STOCK_BLOCKS: NonStockBlock[] = [
  {
    id: 'NS-1',
    label: 'Other use',
    xFt: 10.5,
    yFt: 0,
    wFt: 2.5,
    hFt: 2.5,
    xIn: 10.5 * 12,
    yIn: 0,
    wIn: 2.5 * 12,
    hIn: 2.5 * 12,
  },
  {
    id: 'NS-2',
    label: 'Other use',
    xFt: 16,
    yFt: 0,
    wFt: 8,
    hFt: 4.5,
    xIn: 16 * 12,
    yIn: 0,
    wIn: 8 * 12,
    hIn: 4.5 * 12,
  },
  {
    id: 'NS-3',
    label: 'Other use',
    xFt: 16,
    yFt: 13.5,
    wFt: 3.5,
    hFt: 4,
    xIn: 16 * 12,
    yIn: 13.5 * 12,
    wIn: 3.5 * 12,
    hIn: 4 * 12,
  },
  {
    id: 'NS-4',
    label: 'Other use',
    xFt: 28,
    yFt: 10.5,
    wFt: 3,
    hFt: 3,
    xIn: 28 * 12,
    yIn: 10.5 * 12,
    wIn: 3 * 12,
    hIn: 3 * 12,
  },
  {
    id: 'NS-5',
    label: 'Other use',
    xFt: 28,
    yFt: 13.5,
    wFt: 4.5,
    hFt: 8,
    xIn: 28 * 12,
    yIn: 13.5 * 12,
    wIn: 4.5 * 12,
    hIn: 8 * 12,
  },
];

/** Standard ray-casting point-in-polygon algorithm. */
export function pointInPolygonRayCast(
  px: number,
  py: number,
  polygon: Point[]
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersects =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Checks if an axis-aligned polygon edge strictly crosses the interior of a rectangle. */
function segmentIntersectsRectInterior(
  a: Point,
  b: Point,
  rx1: number,
  ry1: number,
  rx2: number,
  ry2: number
): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);

  // Axis-aligned segments (all facility polygons are rectilinear)
  if (Math.abs(a.x - b.x) < 1e-6) {
    const x = a.x;
    return x > rx1 && x < rx2 && maxY > ry1 && minY < ry2;
  }
  if (Math.abs(a.y - b.y) < 1e-6) {
    const y = a.y;
    return y > ry1 && y < ry2 && maxX > rx1 && minX < rx2;
  }

  // Fallback Liang-Barsky for general segments
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - rx1, rx2 - a.x, a.y - ry1, ry2 - a.y];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] <= 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 < t1;
}

/**
 * Validates whether a stack rectangle (xIn, yIn, widthIn, depthIn) fits completely
 * inside a single stockable zone using ray-casting point-in-polygon inset by 0.05 in.
 */
export function isRectInsideZoneInset(
  xIn: number,
  yIn: number,
  widthIn: number,
  depthIn: number,
  polygon: Point[],
  inset = POLYGON_INSET_IN
): boolean {
  const rx1 = xIn + inset;
  const ry1 = yIn + inset;
  const rx2 = xIn + widthIn - inset;
  const ry2 = yIn + depthIn - inset;

  if (rx2 <= rx1 || ry2 <= ry1) return false;

  // Test 4 corners + center + edge midpoints via ray-casting
  const cx = (rx1 + rx2) / 2;
  const cy = (ry1 + ry2) / 2;
  const testPoints: Point[] = [
    { x: rx1, y: ry1 },
    { x: rx2, y: ry1 },
    { x: rx2, y: ry2 },
    { x: rx1, y: ry2 },
    { x: cx, y: cy },
    { x: cx, y: ry1 },
    { x: cx, y: ry2 },
    { x: rx1, y: cy },
    { x: rx2, y: cy },
  ];

  for (const pt of testPoints) {
    if (!pointInPolygonRayCast(pt.x, pt.y, polygon)) {
      return false;
    }
  }

  // Ensure no polygon vertex is inside the inset rectangle & no polygon edge cuts through it
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % polygon.length];
    if (p1.x > rx1 && p1.x < rx2 && p1.y > ry1 && p1.y < ry2) {
      return false;
    }
    if (segmentIntersectsRectInterior(p1, p2, rx1, ry1, rx2, ry2)) {
      return false;
    }
  }

  return true;
}

export function findContainingZone(
  xIn: number,
  yIn: number,
  widthIn: number,
  depthIn: number
): ZoneDef['id'] | null {
  for (const zone of STOCKABLE_ZONES) {
    if (isRectInsideZoneInset(xIn, yIn, widthIn, depthIn, zone.polygonIn)) {
      return zone.id;
    }
  }
  return null;
}

export function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ad: number,
  bx: number,
  by: number,
  bw: number,
  bd: number,
  gap = 0
): boolean {
  return (
    ax < bx + bw + gap &&
    ax + aw + gap > bx &&
    ay < by + bd + gap &&
    ay + ad + gap > by
  );
}

export function getStackBox(stack: WarehouseStack): {
  xIn: number;
  yIn: number;
  widthIn: number;
  depthIn: number;
} {
  const skuDef = SKU_MAP[stack.sku];
  if (!skuDef) {
    return { xIn: stack.xIn, yIn: stack.yIn, widthIn: 12, depthIn: 12 };
  }
  const { widthIn, depthIn } = getStackFootprint(
    skuDef,
    stack.casesAcross,
    stack.casesDeep,
    stack.rotated
  );
  return { xIn: stack.xIn, yIn: stack.yIn, widthIn, depthIn };
}

export function validateStackPlacement(
  xIn: number,
  yIn: number,
  widthIn: number,
  depthIn: number,
  existingStacks: WarehouseStack[],
  ignoreStackId?: string,
  requiredGap = 0
): PlacementValidation {
  const zoneId = findContainingZone(xIn, yIn, widthIn, depthIn);
  const inBounds = zoneId !== null;

  const overlapsWith: string[] = [];
  for (const other of existingStacks) {
    if (ignoreStackId && other.id === ignoreStackId) continue;
    const box = getStackBox(other);
    if (
      rectsOverlap(
        xIn,
        yIn,
        widthIn,
        depthIn,
        box.xIn,
        box.yIn,
        box.widthIn,
        box.depthIn,
        requiredGap
      )
    ) {
      overlapsWith.push(other.id);
    }
  }

  const valid = inBounds && overlapsWith.length === 0;
  let reason: string | null = null;
  if (!inBounds && overlapsWith.length > 0) {
    reason = `Out of stockable zone & overlaps ${overlapsWith.join(', ')}`;
  } else if (!inBounds) {
    reason = 'Must fit completely within a single stockable zone';
  } else if (overlapsWith.length > 0) {
    reason = `Overlaps stack ${overlapsWith.join(', ')}`;
  }

  return {
    valid,
    zoneId,
    inBounds,
    overlapsWith,
    reason,
  };
}

function getZoneBounds(zone: ZoneDef) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of zone.polygonIn) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Finds an auto-suggested open spot for a stack:
 * 1. Prioritizes open stockable floor behind/below existing stacks of the same SKU with a 3-inch gap.
 * 2. Scans the zone(s) containing that SKU with a 3-inch gap.
 * 3. Scans all zones (A-E) with a 3-inch gap.
 * 4. Falls back to 0-inch gap if floor is tightly packed.
 */
export function suggestOpenSpot(
  sku: string,
  widthIn: number,
  depthIn: number,
  existingStacks: WarehouseStack[],
  ignoreStackId?: string
): { xIn: number; yIn: number; zoneId: ZoneDef['id'] | null } {
  const sameSkuStacks = existingStacks.filter(
    (s) => s.sku === sku && s.id !== ignoreStackId
  );

  const isSpotValid = (x: number, y: number, gap: number) => {
    const res = validateStackPlacement(
      x,
      y,
      widthIn,
      depthIn,
      existingStacks,
      ignoreStackId,
      gap
    );
    return res.valid ? res.zoneId : null;
  };

  // 1. Direct neighbors behind/below existing stacks of the same SKU (3-inch gap)
  const preferredZones = new Set<ZoneDef['id']>();
  for (const s of sameSkuStacks) {
    const box = getStackBox(s);
    const sZone = findContainingZone(box.xIn, box.yIn, box.widthIn, box.depthIn);
    if (sZone) preferredZones.add(sZone);

    const candidates: [number, number][] = [
      // Directly below
      [Math.round(box.xIn), Math.ceil(box.yIn + box.depthIn + AUTO_SUGGEST_GAP_IN)],
      // Directly behind / right
      [Math.ceil(box.xIn + box.widthIn + AUTO_SUGGEST_GAP_IN), Math.round(box.yIn)],
      // Diagonal below-right
      [
        Math.ceil(box.xIn + box.widthIn + AUTO_SUGGEST_GAP_IN),
        Math.ceil(box.yIn + box.depthIn + AUTO_SUGGEST_GAP_IN),
      ],
      // Left of existing stack
      [Math.floor(box.xIn - widthIn - AUTO_SUGGEST_GAP_IN), Math.round(box.yIn)],
      // Above existing stack
      [Math.round(box.xIn), Math.floor(box.yIn - depthIn - AUTO_SUGGEST_GAP_IN)],
    ];

    for (const [cx, cy] of candidates) {
      const z = isSpotValid(cx, cy, AUTO_SUGGEST_GAP_IN);
      if (z) return { xIn: cx, yIn: cy, zoneId: z };
    }
  }

  // Order zones: zones with same SKU first, then A..E
  const orderedZones = [
    ...STOCKABLE_ZONES.filter((z) => preferredZones.has(z.id)),
    ...STOCKABLE_ZONES.filter((z) => !preferredZones.has(z.id)),
  ];

  // 2 & 3. Scan zones on 3-inch grid, then 1-inch grid with 3-inch gap
  for (const step of [3, 1]) {
    for (const zone of orderedZones) {
      const bounds = getZoneBounds(zone);
      const maxStartX = Math.floor(bounds.maxX - widthIn);
      const maxStartY = Math.floor(bounds.maxY - depthIn);
      for (let y = Math.ceil(bounds.minY); y <= maxStartY; y += step) {
        for (let x = Math.ceil(bounds.minX); x <= maxStartX; x += step) {
          const z = isSpotValid(x, y, AUTO_SUGGEST_GAP_IN);
          if (z) return { xIn: x, yIn: y, zoneId: z };
        }
      }
    }
  }

  // 4. Tight fallback (0-inch gap)
  for (const zone of orderedZones) {
    const bounds = getZoneBounds(zone);
    const maxStartX = Math.floor(bounds.maxX - widthIn);
    const maxStartY = Math.floor(bounds.maxY - depthIn);
    for (let y = Math.ceil(bounds.minY); y <= maxStartY; y += 2) {
      for (let x = Math.ceil(bounds.minX); x <= maxStartX; x += 2) {
        const z = isSpotValid(x, y, 0);
        if (z) return { xIn: x, yIn: y, zoneId: z };
      }
    }
  }

  return { xIn: 6, yIn: 6, zoneId: null };
}

export function polygonToSvgPoints(polygon: Point[]): string {
  return polygon.map((p) => `${p.x},${p.y}`).join(' ');
}

export function formatInchesAsFeetInches(inches: number): string {
  const ft = Math.floor(inches / 12);
  const rem = Number((inches % 12).toFixed(1));
  return `${ft}' ${rem}"`;
}
