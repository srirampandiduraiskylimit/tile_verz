/**
 * Common floor & tile sizes for dropdowns (admin upload form and visualizer).
 * Dynamic: preset list + "Custom" option so new sizes can be added without code changes.
 */
export const CUSTOM_SIZE_VALUE = '__custom__';

export const TILE_SIZE_OPTIONS = [
  // Small / wall
  { width: 100, height: 100, label: '100 × 100 mm' },
  { width: 150, height: 150, label: '150 × 150 mm' },
  { width: 200, height: 200, label: '200 × 200 mm' },
  { width: 200, height: 400, label: '200 × 400 mm' },
  { width: 250, height: 250, label: '250 × 250 mm' },
  { width: 300, height: 300, label: '300 × 300 mm' },
  { width: 300, height: 450, label: '300 × 450 mm' },
  { width: 300, height: 600, label: '300 × 600 mm' },
  { width: 300, height: 900, label: '300 × 900 mm' },
  { width: 400, height: 400, label: '400 × 400 mm' },
  { width: 450, height: 450, label: '450 × 450 mm' },
  // Medium / floor
  { width: 500, height: 500, label: '500 × 500 mm' },
  { width: 600, height: 300, label: '600 × 300 mm' },
  { width: 600, height: 600, label: '600 × 600 mm' },
  { width: 600, height: 900, label: '600 × 900 mm' },
  { width: 600, height: 1200, label: '600 × 1200 mm' },
  { width: 800, height: 400, label: '800 × 400 mm' },
  { width: 800, height: 800, label: '800 × 800 mm' },
  { width: 900, height: 450, label: '900 × 450 mm' },
  { width: 900, height: 900, label: '900 × 900 mm' },
  // Large format
  { width: 1000, height: 1000, label: '1000 × 1000 mm' },
  { width: 1200, height: 600, label: '1200 × 600 mm' },
  { width: 1200, height: 1200, label: '1200 × 1200 mm' },
  { width: 1600, height: 800, label: '1600 × 800 mm' },
  { width: 1800, height: 900, label: '1800 × 900 mm' },
  { width: 2400, height: 1200, label: '2400 × 1200 mm' },
];

export function getSizeByLabel(label, customWidth, customHeight) {
  if (label === CUSTOM_SIZE_VALUE && customWidth != null && customHeight != null) {
    const w = Number(customWidth) || 600;
    const h = Number(customHeight) || 600;
    return { width: Math.max(1, w), height: Math.max(1, h) };
  }
  const found = TILE_SIZE_OPTIONS.find((s) => s.label === label);
  return found ? { width: found.width, height: found.height } : { width: 600, height: 600 };
}

export function getSizeOptionKey(width, height) {
  const w = Number(width) || 600;
  const h = Number(height) || 600;
  const found = TILE_SIZE_OPTIONS.find((s) => s.width === w && s.height === h);
  return found ? found.label : `${w} × ${h} mm`;
}

export function isCustomSize(sizeKey) {
  return sizeKey === CUSTOM_SIZE_VALUE;
}
