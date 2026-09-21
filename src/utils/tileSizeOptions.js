/**
 * Common floor & tile sizes for dropdowns (admin upload form and visualizer).
 * Dynamic: preset list + "Custom" option so new sizes can be added without code changes.
 */
export const CUSTOM_SIZE_VALUE = '__custom__';

export const TILE_SIZE_OPTIONS = [
  // Small / wall
  { width: 100, height: 100, label: '100 × 100 mm (10 × 10 cm)' },
  { width: 150, height: 150, label: '150 × 150 mm (15 × 15 cm)' },
  { width: 200, height: 200, label: '200 × 200 mm (20 × 20 cm)' },
  { width: 200, height: 400, label: '200 × 400 mm (20 × 40 cm)' },
  { width: 250, height: 250, label: '250 × 250 mm (25 × 25 cm)' },
  { width: 300, height: 300, label: '300 × 300 mm (30 × 30 cm)' },
  { width: 300, height: 450, label: '300 × 450 mm (30 × 45 cm)' },
  { width: 300, height: 600, label: '300 × 600 mm (30 × 60 cm)' },
  { width: 300, height: 900, label: '300 × 900 mm (30 × 90 cm)' },
  { width: 400, height: 400, label: '400 × 400 mm (40 × 40 cm)' },
  { width: 450, height: 450, label: '450 × 450 mm (45 × 45 cm)' },
  // Medium / floor
  { width: 500, height: 500, label: '500 × 500 mm (50 × 50 cm)' },
  { width: 600, height: 300, label: '600 × 300 mm (60 × 30 cm)' },
  { width: 600, height: 600, label: '600 × 600 mm (60 × 60 cm)' },
  { width: 600, height: 900, label: '600 × 900 mm (60 × 90 cm)' },
  { width: 600, height: 1200, label: '600 × 1200 mm (60 × 120 cm)' },
  { width: 800, height: 400, label: '800 × 400 mm (80 × 40 cm)' },
  { width: 800, height: 800, label: '800 × 800 mm (80 × 80 cm)' },
  { width: 900, height: 450, label: '900 × 450 mm (90 × 45 cm)' },
  { width: 900, height: 900, label: '900 × 900 mm (90 × 90 cm)' },
  // Large format
  { width: 1000, height: 1000, label: '1000 × 1000 mm (100 × 100 cm)' },
  { width: 1200, height: 600, label: '1200 × 600 mm (120 × 60 cm)' },
  { width: 1600, height: 800, label: '1600 × 800 mm (160 × 80 cm)' },
  { width: 1800, height: 900, label: '1800 × 900 mm (180 × 90 cm)' },
  { width: 2400, height: 1200, label: '2400 × 1200 mm (240 × 120 cm)' },
];

export const UPLOAD_TILE_SIZE_OPTIONS = [
  { width: 300, height: 450, label: '300 × 450 mm' },
  { width: 400, height: 400, label: '400 × 400 mm' },
  { width: 300, height: 600, label: '300 × 600 mm' },
  { width: 600, height: 600, label: '600 × 600 mm' },
  { width: 600, height: 1200, label: '600 × 1200 mm' },
];

export function getSizeByLabel(label, customWidth, customHeight) {
  if (
    (label === CUSTOM_SIZE_VALUE || label === 'custom' || label === 'Custom size') &&
    customWidth != null &&
    customHeight != null
  ) {
    const w = Number(customWidth);
    const h = Number(customHeight);
    if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
      return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
    }
  }

  const strLabel = String(label || '').trim();
  if (!strLabel) {
    return { width: 600, height: 600 };
  }

  // 1. Direct exact label match
  const allOptions = [...UPLOAD_TILE_SIZE_OPTIONS, ...TILE_SIZE_OPTIONS];
  let found = allOptions.find((s) => s.label === strLabel);
  if (found) {
    return { width: found.width, height: found.height };
  }

  // 2. Case-insensitive or partial match against s.label or s.width x s.height
  const lower = strLabel.toLowerCase();
  found = allOptions.find(
    (s) =>
      s.label.toLowerCase() === lower ||
      s.label.toLowerCase().startsWith(lower) ||
      lower.startsWith(s.label.toLowerCase()) ||
      lower.startsWith(`${s.width} × ${s.height}`) ||
      lower.startsWith(`${s.width} x ${s.height}`)
  );
  if (found) {
    return { width: found.width, height: found.height };
  }

  // 3. Extract dimensions via regex (e.g. "400 × 400 mm", "400x400", "400 * 400", "400 X 400 MM")
  const match = strLabel.match(/^(\d+(?:\.\d+)?)\s*[xX×*,/]\s*(\d+(?:\.\d+)?)/);
  if (match) {
    const w = Math.round(Number(match[1]));
    const h = Math.round(Number(match[2]));
    if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
      return { width: w, height: h };
    }
  }

  // 4. Fallback to customWidth & customHeight if valid numbers provided
  const cw = Number(customWidth);
  const ch = Number(customHeight);
  if (Number.isFinite(cw) && cw > 0 && Number.isFinite(ch) && ch > 0) {
    return { width: Math.max(1, Math.round(cw)), height: Math.max(1, Math.round(ch)) };
  }

  // 5. Default fallback
  return { width: 600, height: 600 };
}

export function getSizeOptionKey(width, height) {
  const w = Number(width) || 600;
  const h = Number(height) || 600;
  const found = TILE_SIZE_OPTIONS.find((s) => s.width === w && s.height === h);
  return found ? found.label : `${w} × ${h} mm`;
}

export function isCustomSize(sizeKey) {
  return sizeKey === CUSTOM_SIZE_VALUE || sizeKey === 'custom' || sizeKey === 'Custom size';
}
