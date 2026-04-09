import { toTileDimensionMm } from '../../../utils/tileUtils';

function quadToPixels(quad, width, height) {
  if (!Array.isArray(quad) || quad.length < 4) return null;
  return quad.slice(0, 4).map((p) => ({
    x: p.x <= 1 ? p.x * width : p.x,
    y: p.y <= 1 ? p.y * height : p.y,
  }));
}

function polygonBounds(points) {
  if (!points?.length) return { minX: 0, minY: 0, maxX: 1, maxY: 1, width: 1, height: 1 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

function lerpQuad(p0, p1, p2, p3, u, v) {
  return {
    x: (1 - u) * (1 - v) * p0.x + u * (1 - v) * p1.x + u * v * p2.x + (1 - u) * v * p3.x,
    y: (1 - u) * (1 - v) * p0.y + u * (1 - v) * p1.y + u * v * p2.y + (1 - u) * v * p3.y,
  };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

const FT_TO_MM = 304.8;

/**
 * Fixed room calibration for tile repeat math (feet -> mm).
 * Walls: 18 ft horizontal run x 10 ft vertical. Floors: same nominal 18 ft x 10 ft footprint.
 */
export const ROOM_CALIBRATION_FT = {
  horizontalSpan: 18,
  verticalSpan: 10,
};

const DEFAULT_SURFACE_SIZE_MM = {
  wall: {
    width: ROOM_CALIBRATION_FT.horizontalSpan * FT_TO_MM,
    height: ROOM_CALIBRATION_FT.verticalSpan * FT_TO_MM,
  },
  floor: {
    width: ROOM_CALIBRATION_FT.horizontalSpan * FT_TO_MM,
    height: ROOM_CALIBRATION_FT.verticalSpan * FT_TO_MM,
  },
};

function normalizeTileDimensionToMm(value) {
  const mm = toTileDimensionMm(value);
  return mm != null && mm > 0 ? mm : 600;
}

function resolveSurfaceType(surfaceType = 'wall') {
  const raw = `${surfaceType}`.toLowerCase();
  if (raw.includes('floor')) return 'floor';
  return 'wall';
}

export function computeSurfaceRepeats({
  quad,
  roomWidth,
  roomHeight,
  patternWidth,
  patternHeight,
  tileSizeMm = { width: 600, height: 600 },
  rowCount,
  columnCount,
  layout = 'straight',
  surfaceType = 'wall',
  patternPhysicalHeightMm = 0,
  patternBandCount = 0,
  wallMaxTileCourses = 0,
  aspectRatioCalibrate = false,
}) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  const bounds = polygonBounds(pxQuad);
  const sizeW = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.width ?? 600));
  const sizeH = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.height ?? 600));
  const kind = resolveSurfaceType(surfaceType);
  const physical = DEFAULT_SURFACE_SIZE_MM[kind] || DEFAULT_SURFACE_SIZE_MM.wall;

  // When we don't have a precise quad/polygon calibration, the app previously assumed
  // roomWidth:roomHeight matches our fixed physical aspect (18ft:10ft => 1.8).
  // Some uploaded rooms (e.g. bathroom-3) differ in aspect ratio, which breaks
  // the mm-to-pixel mapping for tile size.
  // If enabled, adjust physical.width so mm-per-pixel is consistent with the image.
  if (aspectRatioCalibrate && Number.isFinite(roomWidth) && Number.isFinite(roomHeight) && roomHeight > 0) {
    const mmPerPx = physical.height / roomHeight;
    physical.width = mmPerPx * roomWidth;
  }

  // Primary rule: fixed physical room size controls tile count.
  let x = physical.width / sizeW;
  let y = physical.height / sizeH;

  // Enforce minimum 4 rows for floor surfaces as requested.
  // This ensures at least 4 tiles fit vertically, scaling them down if needed.
  // We also check for surfaces at the bottom of the room that might be mislabeled floors.
  const isLikelyFloor = kind === 'floor' || (kind === 'wall' && bounds.maxY > 0.8 && bounds.height < roomHeight * 0.5);
  if (isLikelyFloor && y < 4) {
    const scale = 4 / y;
    y = 4;
    x *= scale; // Maintain aspect ratio
  }

  x = clamp(x, 1, 80);
  y = clamp(y, 1, 80);

  // Fallback to bounds-based when physical calibration is unavailable.
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const sizeScaleX = 600 / sizeW;
    const sizeScaleY = 600 / sizeH;
    const baseX = bounds.width / Math.max(1, patternWidth);
    const baseY = bounds.height / Math.max(1, patternHeight);
    x = clamp(baseX * sizeScaleX, 1, 80);
    y = clamp(baseY * sizeScaleY, 1, 80);
  }

  // Row/stack: repeat metadata only when wallMaxTileCourses > 0 (cropped pattern). Default wainscot uses repeatsY = 1.
  if (layout === 'row' || layout === 'stack') {
    const pHmm = Number(patternPhysicalHeightMm) || 0;
    const bands = Math.max(0, Math.round(Number(patternBandCount) || 0));
    if (pHmm > 0 && bands > 0) {
      const wallHmm = physical.height;
      let yRep = Math.max(1, Math.round(wallHmm / pHmm));
      const cap = Number(wallMaxTileCourses) || 0;
      if (cap > 0) {
        const maxRepeatsByCap = Math.max(1, Math.floor(cap / bands));
        yRep = Math.min(yRep, maxRepeatsByCap);
      }
      y = clamp(yRep, 1, 80);
    } else {
      y = 1;
    }
  } else if (rowCount != null && rowCount >= 1) {
    y = Math.max(1, Math.round(rowCount));
  }
  if (columnCount != null && columnCount >= 1) x = Math.max(1, Math.round(columnCount));
  return { x, y };
}

function mapUV(u, v, rowIdx, layout, rotationDeg) {
  let uu = u;
  let vv = v;
  if (layout === 'brick') {
    uu += rowIdx % 2 === 0 ? 0 : 0.5;
  }
  if (rotationDeg === 90) {
    const t = uu;
    uu = vv;
    vv = 1 - t;
  }
  return { u: uu, v: vv };
}

function drawTexturedTriangle(ctx, pattern, pw, ph, su0, sv0, su1, sv1, su2, sv2, dx0, dy0, dx1, dy1, dx2, dy2) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx1, dy1);
  ctx.lineTo(dx2, dy2);
  ctx.closePath();
  ctx.clip();

  const sx0 = su0 * pw, sy0 = sv0 * ph;
  const sx1 = su1 * pw, sy1 = sv1 * ph;
  const sx2 = su2 * pw, sy2 = sv2 * ph;
  const den = (sx0 - sx2) * (sy1 - sy2) - (sx1 - sx2) * (sy0 - sy2);
  if (Math.abs(den) < 1e-6) { ctx.restore(); return; }

  const a = ((dx0 - dx2) * (sy1 - sy2) - (dx1 - dx2) * (sy0 - sy2)) / den;
  const b = ((dx1 - dx2) * (sy0 - sy2) - (dx0 - dx2) * (sy1 - sy2)) / den;
  const c = dx2 - a * sx2 - b * sy2;
  const d = ((dy0 - dy2) * (sy1 - sy2) - (dy1 - dy2) * (sy0 - sy2)) / den;
  const e = ((dy1 - dy2) * (sy0 - sy2) - (dy0 - dy2) * (sy1 - sy2)) / den;
  const f = dy2 - d * sx2 - e * sy2;

  ctx.transform(a, d, b, e, c, f);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, pw * 100, ph * 100);
  ctx.restore();
}

export function drawPatternIntoQuad(ctx, {
  patternCanvas,
  quad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  subdivisions = 16,
  layout = 'straight',
  rotationDeg = 0,
}) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  if (!pxQuad) return;
  const [p0, p1, p2, p3] = pxQuad;
  const pattern = ctx.createPattern(patternCanvas, 'repeat');
  if (!pattern) return;
  const pw = Math.max(1, patternCanvas.width);
  const ph = Math.max(1, patternCanvas.height);

  for (let r = 0; r < subdivisions; r++) {
    const v0 = r / subdivisions;
    const v1 = (r + 1) / subdivisions;
    for (let c = 0; c < subdivisions; c++) {
      const u0 = c / subdivisions;
      const u1 = (c + 1) / subdivisions;
      const q0 = lerpQuad(p0, p1, p2, p3, u0, v0);
      const q1 = lerpQuad(p0, p1, p2, p3, u1, v0);
      const q2 = lerpQuad(p0, p1, p2, p3, u1, v1);
      const q3 = lerpQuad(p0, p1, p2, p3, u0, v1);

      const uv0 = mapUV(u0 * repeatsX, v0 * repeatsY, r, layout, rotationDeg);
      const uv1 = mapUV(u1 * repeatsX, v0 * repeatsY, r, layout, rotationDeg);
      const uv2 = mapUV(u1 * repeatsX, v1 * repeatsY, r + 1, layout, rotationDeg);
      const uv3 = mapUV(u0 * repeatsX, v1 * repeatsY, r + 1, layout, rotationDeg);

      drawTexturedTriangle(ctx, pattern, pw, ph, uv0.u, uv0.v, uv1.u, uv1.v, uv3.u, uv3.v, q0.x, q0.y, q1.x, q1.y, q3.x, q3.y);
      drawTexturedTriangle(ctx, pattern, pw, ph, uv1.u, uv1.v, uv2.u, uv2.v, uv3.u, uv3.v, q1.x, q1.y, q2.x, q2.y, q3.x, q3.y);
    }
  }
}

