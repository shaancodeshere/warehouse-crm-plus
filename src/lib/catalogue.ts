import type { BrandName, BottleSize, SkuDef } from './types';

export const BRAND_HUES: Record<BrandName, number> = {
  Aquafina: 192,
  Pepsi: 228,
  '7up': 130,
  Mirinda: 28,
  'Mountain Dew': 72,
};

interface SizeSpec {
  caseWidthIn: number;
  caseDepthIn: number;
  bottleGrid: string;
  bottlesPerCase: number;
  bottleDiaIn: number;
  sizeCategory: 'Big' | 'Medium' | 'Small';
  sizeLabel: string;
  defaultPriceINR: number;
  lightness: number;
  saturation: number;
}

/** Lighter shade for smaller bottle sizes */
const SIZE_SPECS: Record<BottleSize, SizeSpec> = {
  '2L': {
    caseWidthIn: 13.5,
    caseDepthIn: 13.5,
    bottleGrid: '3×3',
    bottlesPerCase: 9,
    bottleDiaIn: 4.5,
    sizeCategory: 'Big',
    sizeLabel: '2L',
    defaultPriceINR: 760,
    lightness: 30,
    saturation: 74,
  },
  '1L': {
    caseWidthIn: 10.5,
    caseDepthIn: 14,
    bottleGrid: '3×4',
    bottlesPerCase: 12,
    bottleDiaIn: 3.5,
    sizeCategory: 'Medium',
    sizeLabel: '1L',
    defaultPriceINR: 620,
    lightness: 36,
    saturation: 74,
  },
  '750': {
    caseWidthIn: 10.5,
    caseDepthIn: 14,
    bottleGrid: '3×4',
    bottlesPerCase: 12,
    bottleDiaIn: 3.5,
    sizeCategory: 'Medium',
    sizeLabel: '750ml',
    defaultPriceINR: 540,
    lightness: 42,
    saturation: 74,
  },
  '500': {
    caseWidthIn: 15,
    caseDepthIn: 10,
    bottleGrid: '6×4',
    bottlesPerCase: 24,
    bottleDiaIn: 2.5,
    sizeCategory: 'Small',
    sizeLabel: '500ml',
    defaultPriceINR: 840,
    lightness: 49,
    saturation: 74,
  },
  '250': {
    caseWidthIn: 15,
    caseDepthIn: 10,
    bottleGrid: '6×4',
    bottlesPerCase: 24,
    bottleDiaIn: 2.5,
    sizeCategory: 'Small',
    sizeLabel: '250ml',
    defaultPriceINR: 480,
    lightness: 55,
    saturation: 76,
  },
  GLS: {
    caseWidthIn: 15,
    caseDepthIn: 10,
    bottleGrid: '6×4',
    bottlesPerCase: 24,
    bottleDiaIn: 2.5,
    sizeCategory: 'Small',
    sizeLabel: 'Glass 250ml',
    defaultPriceINR: 560,
    lightness: 61,
    saturation: 78,
  },
};

function makeSku(sku: string, brand: BrandName, size: BottleSize): SkuDef {
  const hue = BRAND_HUES[brand];
  const spec = SIZE_SPECS[size];
  const needsDarkText =
    spec.lightness >= 54 || (hue >= 60 && hue <= 140 && spec.lightness >= 44);
  const textColor = needsDarkText ? '#0f172a' : '#ffffff';
  const borderColor = `hsl(${hue} ${Math.min(86, spec.saturation + 8)}% ${Math.max(16, spec.lightness - 15)}%)`;
  // Aquafina wholesale rate adjustment
  const brandMultiplier = brand === 'Aquafina' ? 0.65 : 1;

  return {
    sku,
    displayName: `${brand} ${spec.sizeLabel}`,
    brand,
    size,
    hue,
    saturation: spec.saturation,
    lightness: spec.lightness,
    textColor,
    borderColor,
    caseWidthIn: spec.caseWidthIn,
    caseDepthIn: spec.caseDepthIn,
    bottleGrid: spec.bottleGrid,
    bottlesPerCase: spec.bottlesPerCase,
    bottleDiaIn: spec.bottleDiaIn,
    sizeCategory: spec.sizeCategory,
    unitPriceINR: Math.round(spec.defaultPriceINR * brandMultiplier),
  };
}

export const SKU_CATALOGUE: SkuDef[] = [
  // Aquafina (2)
  makeSku('AQF-2L', 'Aquafina', '2L'),
  makeSku('AQF-1L', 'Aquafina', '1L'),

  // Pepsi (6)
  makeSku('PEP-2L', 'Pepsi', '2L'),
  makeSku('PEP-1L', 'Pepsi', '1L'),
  makeSku('PEP-750', 'Pepsi', '750'),
  makeSku('PEP-500', 'Pepsi', '500'),
  makeSku('PEP-250', 'Pepsi', '250'),
  makeSku('PEP-GLS', 'Pepsi', 'GLS'),

  // 7up (6)
  makeSku('7UP-2L', '7up', '2L'),
  makeSku('7UP-1L', '7up', '1L'),
  makeSku('7UP-750', '7up', '750'),
  makeSku('7UP-500', '7up', '500'),
  makeSku('7UP-250', '7up', '250'),
  makeSku('7UP-GLS', '7up', 'GLS'),

  // Mirinda (6)
  makeSku('MIR-2L', 'Mirinda', '2L'),
  makeSku('MIR-1L', 'Mirinda', '1L'),
  makeSku('MIR-750', 'Mirinda', '750'),
  makeSku('MIR-500', 'Mirinda', '500'),
  makeSku('MIR-250', 'Mirinda', '250'),
  makeSku('MIR-GLS', 'Mirinda', 'GLS'),

  // Mountain Dew (6)
  makeSku('MTD-2L', 'Mountain Dew', '2L'),
  makeSku('MTD-1L', 'Mountain Dew', '1L'),
  makeSku('MTD-750', 'Mountain Dew', '750'),
  makeSku('MTD-500', 'Mountain Dew', '500'),
  makeSku('MTD-250', 'Mountain Dew', '250'),
  makeSku('MTD-GLS', 'Mountain Dew', 'GLS'),
];

export const SKU_MAP: Record<string, SkuDef> = Object.fromEntries(
  SKU_CATALOGUE.map((item) => [item.sku, item])
);

export const BRANDS: BrandName[] = [
  'Aquafina',
  'Pepsi',
  '7up',
  'Mirinda',
  'Mountain Dew',
];

export function getSkuFillHsl(skuDef: SkuDef): string {
  return `hsl(${skuDef.hue} ${skuDef.saturation}% ${skuDef.lightness}%)`;
}

export function getCaseDimensions(
  skuDef: SkuDef,
  rotated: boolean
): { caseW: number; caseD: number } {
  return rotated
    ? { caseW: skuDef.caseDepthIn, caseD: skuDef.caseWidthIn }
    : { caseW: skuDef.caseWidthIn, caseD: skuDef.caseDepthIn };
}

/**
 * Returns the effective visual grid columns/rows and cell dimensions.
 * When rotated 90°, the entire stack footprint rotates 90° so width and depth
 * swap cleanly (even for square 2L cases or symmetric grids).
 */
export function getEffectiveStackGrid(
  skuDef: SkuDef,
  casesAcross: number,
  casesDeep: number,
  rotated: boolean
): {
  cols: number;
  rows: number;
  caseW: number;
  caseD: number;
  widthIn: number;
  depthIn: number;
} {
  const { caseW, caseD } = getCaseDimensions(skuDef, rotated);
  const cols = rotated ? casesDeep : casesAcross;
  const rows = rotated ? casesAcross : casesDeep;
  return {
    cols,
    rows,
    caseW,
    caseD,
    widthIn: Number((cols * caseW).toFixed(2)),
    depthIn: Number((rows * caseD).toFixed(2)),
  };
}

export function getStackFootprint(
  skuDef: SkuDef,
  casesAcross: number,
  casesDeep: number,
  rotated: boolean
): { widthIn: number; depthIn: number } {
  const { widthIn, depthIn } = getEffectiveStackGrid(
    skuDef,
    casesAcross,
    casesDeep,
    rotated
  );
  return { widthIn, depthIn };
}
