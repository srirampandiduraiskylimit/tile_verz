// textureMapper.js - FIXED WALL RENDERING WITH PROPER TILE ALIGNMENT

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

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

const FT_TO_MM = 304.8;
const MIN_TILE_ROWS = 1;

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
  if (raw === 'floor' || raw.includes('floor') || raw === 'f') return 'floor';
  if (raw === 'wall' || raw.includes('wall') || raw === 'w') return 'wall';
  return 'wall';
}

function getWallTopEdge(ctx, xPos, windowSize = 3) {
  if (!ctx) return null;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h).data;
  } catch (e) {
    return null;
  }

  const startX = Math.max(0, xPos - Math.floor(windowSize / 2));
  const endX = Math.min(w - 1, xPos + Math.floor(windowSize / 2));

  for (let y = 0; y < h; y++) {
    for (let x = startX; x <= endX; x++) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 10) {
        return y;
      }
    }
  }
  return null;
}

function getWallBottomEdge(ctx, xPos, windowSize = 3, originalBottomY = null) {
  if (originalBottomY && xPos >= 0 && xPos < originalBottomY.length) {
    const startX = Math.max(0, xPos - Math.floor(windowSize / 2));
    const endX = Math.min(originalBottomY.length - 1, xPos + Math.floor(windowSize / 2));
    let sum = 0, count = 0;
    for (let x = startX; x <= endX; x++) {
      if (originalBottomY[x] !== -1) {
        sum += originalBottomY[x];
        count++;
      }
    }
    if (count > 0) return Math.round(sum / count);
  }

  if (!ctx) return null;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h).data;
  } catch (e) {
    return null;
  }

  const startX = Math.max(0, xPos - Math.floor(windowSize / 2));
  const endX = Math.min(w - 1, xPos + Math.floor(windowSize / 2));

  for (let y = h - 1; y >= 0; y--) {
    for (let x = startX; x <= endX; x++) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 10) {
        return y;
      }
    }
  }
  return null;
}

// Scan an X range to find the lowest (max Y) opaque pixel - more robust than single column
function getWallBottomEdgeInRange(imgData, w, h, rangeStartX, rangeEndX) {
  const sx = Math.max(0, Math.floor(rangeStartX));
  const ex = Math.min(w - 1, Math.ceil(rangeEndX));
  for (let y = h - 1; y >= 0; y--) {
    for (let x = sx; x <= ex; x++) {
      // FIX: was `(y * w + x) * 3 + 4`, a bogus stride that reads the wrong
      // byte (RGBA pixels are 4 bytes apart, alpha is offset 3), so this
      // scan effectively never found the real bottom edge. That's why it was
      // never wired in anywhere - it silently returned garbage.
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 10) return y;
    }
  }
  return null;
}

// Combines the operator-provided originalBottomY override with the corrected
// range-based scan above, so both wall renderers can get one robust bottom
// edge instead of each re-deriving it from a single ±2px column.
function resolveBottomEdgeAt(x, halfWindow, originalBottomY, imgData, w, h) {
  if (originalBottomY && x >= 0 && x < originalBottomY.length) {
    const startX = Math.max(0, x - halfWindow);
    const endX = Math.min(originalBottomY.length - 1, x + halfWindow);
    let sum = 0, count = 0;
    for (let cx = startX; cx <= endX; cx++) {
      if (originalBottomY[cx] !== -1) {
        sum += originalBottomY[cx];
        count++;
      }
    }
    if (count > 0) return Math.round(sum / count);
  }
  if (!imgData) return null;
  return getWallBottomEdgeInRange(imgData, w, h, x - halfWindow, x + halfWindow);
}

// Scan an X range to find the highest (min Y) opaque pixel
function getWallTopEdgeInRange(imgData, w, h, rangeStartX, rangeEndX) {
  const sx = Math.max(0, Math.floor(rangeStartX));
  const ex = Math.min(w - 1, Math.ceil(rangeEndX));
  for (let y = 0; y < h; y++) {
    for (let x = sx; x <= ex; x++) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 10) return y;
    }
  }
  return null;
}

function getWallContour(ctx) {
  if (!ctx) return null;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h).data;
  } catch (e) {
    return null;
  }

  let minX = w, maxX = 0, minY = h, maxY = 0;
  let found = false;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return { minX: 0, maxX: w, minY: 0, maxY: h, width: w, height: h };
  }

  return {
    minX: Math.max(0, minX),
    maxX: Math.min(w, maxX),
    minY: Math.max(0, minY),
    maxY: Math.min(h, maxY),
    width: maxX - minX,
    height: maxY - minY
  };
}

function getRobustLine(imgData, w, h, minX, maxX, isTop) {
  if (!imgData) {
    return { m: 0, c: isTop ? 0 : h - 1 };
  }
  const span = maxX - minX;
  if (span <= 10) {
    return { m: 0, c: isTop ? 0 : h - 1 };
  }

  const points = [];
  const steps = 15;
  for (let i = 1; i < steps; i++) {
    const x = minX + (i / steps) * span;
    const y = isTop
      ? getWallTopEdgeInRange(imgData, w, h, x - 3, x + 3)
      : getWallBottomEdgeInRange(imgData, w, h, x - 3, x + 3);
    if (y !== null) {
      points.push({ x, y });
    }
  }

  if (points.length < 2) {
    return { m: 0, c: isTop ? 0 : h - 1 };
  }

  let bestLine = null;
  let maxInliers = -1;

  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const p1 = points[i];
      const p2 = points[j];
      const dx = p2.x - p1.x;
      if (Math.abs(dx) < 10) continue;

      const m = (p2.y - p1.y) / dx;
      const c = p1.y - m * p1.x;

      let inliers = 0;
      for (const p of points) {
        const expectedY = m * p.x + c;
        const diff = p.y - expectedY;

        if (Math.abs(diff) <= 6) {
          inliers++;
        }
      }

      if (inliers > maxInliers) {
        maxInliers = inliers;
        bestLine = { m, c };
      }
    }
  }

  if (!bestLine) {
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    const n = points.length;
    for (const p of points) {
      sumX += p.x;
      sumY += p.y;
      sumXY += p.x * p.y;
      sumXX += p.x * p.x;
    }
    const m = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX || 1);
    const c = (sumY - m * sumX) / n;
    bestLine = { m, c };
  }

  return bestLine;
}

function calculateSideWallDepth(quad, roomWidth, roomHeight, orientation, ctx) {
  const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
  const rH = roomHeight || (ctx ? ctx.canvas.height : 768);
  const pxQuad = quadToPixels(quad, rW, rH);
  if (!pxQuad || pxQuad.length < 4) return 3048;

  let x_L = 0;
  let x_R = 0;
  let h_front = 0;
  let h_back = 0;

  let contour = null;
  if (ctx) {
    contour = getWallContour(ctx);
  }

  if (contour) {
    x_L = contour.minX;
    x_R = contour.maxX;
    let repeatsMaskImgData;
    try {
      repeatsMaskImgData = ctx.getImageData(0, 0, rW, rH).data;
    } catch (_) {
      repeatsMaskImgData = null;
    }

    const lineTop = getRobustLine(repeatsMaskImgData, rW, rH, contour.minX, contour.maxX, true);
    const lineBottom = getRobustLine(repeatsMaskImgData, rW, rH, contour.minX, contour.maxX, false);

    const y_top_L = lineTop.m * x_L + lineTop.c;
    const y_bot_L = lineBottom.m * x_L + lineBottom.c;
    const y_top_R = lineTop.m * x_R + lineTop.c;
    const y_bot_R = lineBottom.m * x_R + lineBottom.c;

    if (orientation === 'left') {
      h_front = y_bot_L - y_top_L;
      h_back = y_bot_R - y_top_R;
    } else {
      h_front = y_bot_R - y_top_R;
      h_back = y_bot_L - y_top_L;
    }
  } else {
    const [ap0, ap1, ap2, ap3] = pxQuad;
    x_L = Math.min(ap0.x, ap1.x, ap2.x, ap3.x);
    x_R = Math.max(ap0.x, ap1.x, ap2.x, ap3.x);
    if (orientation === 'left') {
      h_front = Math.abs(ap3.y - ap0.y);
      h_back = Math.abs(ap2.y - ap1.y);
    } else {
      h_front = Math.abs(ap3.y - ap0.y);
      h_back = Math.abs(ap2.y - ap1.y);
    }
  }

  if (h_front <= 0) h_front = rH * 0.8;
  if (h_back <= 0) h_back = rH * 0.6;

  const H = 3048;
  const f = rW * 0.866;

  const x_front = orientation === 'left' ? x_L : x_R;
  const x_back = orientation === 'left' ? x_R : x_L;
  const cx = rW / 2;
  const ratio_front = (x_front - cx) / h_front;
  const ratio_back = (x_back - cx) / h_back;
  const diff_inv_h = 1 / h_back - 1 / h_front;

  const D_wall = H * Math.sqrt(
    (ratio_back - ratio_front) ** 2 +
    (f * diff_inv_h) ** 2
  );

  return Number.isFinite(D_wall) && D_wall > 0 ? D_wall : 3048;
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
  minRows = MIN_TILE_ROWS,
  surfaceId = null,
  ctx = null,
  originalBottomY = null,
}) {
  const kind = resolveSurfaceType(surfaceType);
  const orientation = detectWallOrientation(quad, roomWidth, surfaceId);

  if (layout === 'row' && rowCount === 1 && columnCount === 1) {
    if (kind === 'wall' && (orientation === 'left' || orientation === 'right')) {
      const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
      const rH = roomHeight || (ctx ? ctx.canvas.height : 768);
      const D_wall = calculateSideWallDepth(quad, rW, rH, orientation, ctx);
      return { x: D_wall / 5486, y: 1 };
    }
    return { x: 1, y: 1 };
  }

  if (kind === 'wall' && (orientation === 'left' || orientation === 'right')) {
    const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
    const rH = roomHeight || (ctx ? ctx.canvas.height : 768);
    const pxQuad = quadToPixels(quad, rW, rH);
    if (pxQuad && pxQuad.length >= 4) {
      let activeQuad = pxQuad;
      if (ctx) {
        const contour = getWallContour(ctx);
        if (contour) {
          const frontX = orientation === 'left' ? contour.minX : contour.maxX;
          const backX = orientation === 'left' ? contour.maxX : contour.minX;
          // Use the same wider range scan (and single shared imgData fetch)
          // as the actual renderer, instead of the old ±1px single-column
          // sample, so the repeat count is computed from the same edges the
          // wall is actually drawn with.
          let repeatsMaskImgData;
          try { repeatsMaskImgData = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data; } catch (_) { repeatsMaskImgData = null; }
          const lineTop = getRobustLine(repeatsMaskImgData, ctx.canvas.width, ctx.canvas.height, contour.minX, contour.maxX, true);
          const lineBottom = getRobustLine(repeatsMaskImgData, ctx.canvas.width, ctx.canvas.height, contour.minX, contour.maxX, false);
          let frontTopY = lineTop.m * frontX + lineTop.c;
          const backTopY = lineTop.m * backX + lineTop.c;
          let frontBottomY = lineBottom.m * frontX + lineBottom.c;
          let backBottomY = lineBottom.m * backX + lineBottom.c;

          if (orientation === 'left') {
            activeQuad = [
              { x: contour.minX, y: frontTopY },
              { x: contour.maxX, y: backTopY },
              { x: contour.maxX, y: backBottomY },
              { x: contour.minX, y: frontBottomY }
            ];
          } else {
            activeQuad = [
              { x: contour.maxX, y: frontTopY },
              { x: contour.minX, y: backTopY },
              { x: contour.minX, y: backBottomY },
              { x: contour.maxX, y: frontBottomY }
            ];
          }
        }
      }

      const [ap0, ap1, ap2, ap3] = activeQuad;
      const h_front = Math.abs(ap3.y - ap0.y);
      const h_back = Math.abs(ap2.y - ap1.y);

      const bounds = polygonBounds(activeQuad);
      const w_screen = bounds.width;

      const effectiveHeight = Math.max(h_front, h_back);

      const sizeW = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.width ?? 600));
      const sizeH = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.height ?? 600));
      const D_wall = calculateSideWallDepth(quad, rW, rH, orientation, ctx);
      const physical = {
        width: D_wall,
        height: DEFAULT_SURFACE_SIZE_MM.wall.height,
      };

      let x = physical.width / sizeW;
      let y = physical.height / sizeH;

      if (layout === 'row' || layout === 'stack') {
        const pHmm = Number(patternPhysicalHeightMm) || 0;
        const bands = Math.max(0, Math.round(Number(patternBandCount) || 0));
        if (pHmm > 0 && bands > 0) {
          let yRep = Math.max(1, Math.round(physical.height / pHmm));
          const cap = Number(wallMaxTileCourses) || 0;
          if (cap > 0) {
            const maxRepeatsByCap = Math.max(1, Math.floor(cap / bands));
            yRep = Math.min(yRep, maxRepeatsByCap);
          }
          y = yRep;
        } else {
          y = Math.max(1, Number(minRows) || MIN_TILE_ROWS);
        }
      } else if (rowCount != null && rowCount >= 1) {
        y = rowCount;
        if (columnCount != null && columnCount >= 1) {
          x = columnCount;
        } else {
          // Use physical aspect ratio to keep tile sizes consistent under perspective
          const tile_aspect = sizeW / sizeH;
          const physical_aspect = physical.width / physical.height;
          x = Math.max(1, y * (physical_aspect / tile_aspect));
        }
      } else {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          const sizeScaleX = 600 / sizeW;
          const sizeScaleY = 600 / sizeH;
          const baseX = w_screen / Math.max(1, patternWidth);
          const baseY = effectiveHeight / Math.max(1, patternHeight);
          x = baseX * sizeScaleX;
          y = baseY * sizeScaleY;
        }
      }

      const effectiveMinRows = Math.max(1, Number(minRows) || MIN_TILE_ROWS);
      if (y < effectiveMinRows) {
        const scale = effectiveMinRows / y;
        y = effectiveMinRows;
        x *= scale;
      }

      x = clamp(x, 0.01, 120);
      y = clamp(y, effectiveMinRows, 120);

      return { x, y };
    }
  }

  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  const bounds = polygonBounds(pxQuad);
  const sizeW = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.width ?? 600));
  const sizeH = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.height ?? 600));

  let physical = DEFAULT_SURFACE_SIZE_MM[kind] || DEFAULT_SURFACE_SIZE_MM.wall;
  if (kind === 'wall' && orientation === 'center') {
    let useWidth = bounds.width;
    let useHeight = bounds.height;
    if (ctx) {
      const contour = getWallContour(ctx);
      if (contour) {
        useWidth = contour.width;
        useHeight = contour.height;
      }
    }
    const physicalHeight = DEFAULT_SURFACE_SIZE_MM.wall.height;
    const W_center = useWidth * (physicalHeight / Math.max(1, useHeight));
    physical = {
      width: W_center,
      height: physicalHeight,
    };
  }

  if (aspectRatioCalibrate && Number.isFinite(roomWidth) && Number.isFinite(roomHeight) && roomHeight > 0) {
    const mmPerPx = physical.height / roomHeight;
    physical.width = mmPerPx * roomWidth;
  }

  let x = physical.width / sizeW;
  let y = physical.height / sizeH;

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const sizeScaleX = 600 / sizeW;
    const sizeScaleY = 600 / sizeH;
    const baseX = bounds.width / Math.max(1, patternWidth);
    const baseY = bounds.height / Math.max(1, patternHeight);
    x = clamp(baseX * sizeScaleX, 0.01, 80);
    y = clamp(baseY * sizeScaleY, 1, 80);
  }

  const effectiveMinRows = Math.max(1, Number(minRows) || MIN_TILE_ROWS);
  if (y < effectiveMinRows) {
    const scale = effectiveMinRows / y;
    y = effectiveMinRows;
    x *= scale;
  }

  x = clamp(x, 0.01, 120);
  y = clamp(y, effectiveMinRows, 120);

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
      y = clamp(Math.max(yRep, effectiveMinRows), 1, 120);
    } else {
      y = effectiveMinRows;
    }
  } else if (rowCount != null && rowCount >= 1) {
    y = Math.max(1, Math.round(rowCount));
  }

  if (columnCount != null && columnCount >= 1) x = Math.max(1, Math.round(columnCount));

  return { x, y };
}

function detectWallOrientation(quad, roomWidth, surfaceId = null) {
  if (surfaceId) {
    const id = surfaceId.toLowerCase().replace(/[-_]/g, ' ').trim();
    if (id.includes('center') || id.includes('centre') || id.includes('middle')) {
      return 'center';
    }
    if (id.includes('left')) return 'left';
    if (id.includes('right')) return 'right';
  }

  const pxQuad = quadToPixels(quad, roomWidth, 1024);
  if (!pxQuad) return 'center';

  const centerX = pxQuad.reduce((sum, p) => sum + p.x, 0) / pxQuad.length;
  const roomCenterX = roomWidth / 2;

  if (centerX < roomCenterX * 0.8) return 'left';
  if (centerX > roomCenterX * 1.2) return 'right';
  return 'center';
}

function getQuadToUnitSquareHomography(p0, p1, p2, p3) {
  const x0 = p0.x, y0 = p0.y;
  const x1 = p1.x, y1 = p1.y;
  const x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const sumX = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sumY = y0 - y1 + y2 - y3;

  let a, b, c, d, e, f, g, h;

  const den = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(den) < 1e-10) {
    g = 0;
    h = 0;
    a = x1 - x0;
    b = x3 - x0;
    c = x0;
    d = y1 - y0;
    e = y3 - y0;
    f = y0;
  } else {
    g = (sumX * dy2 - sumY * dx2) / den;
    h = (dx1 * sumY - dy1 * sumX) / den;
    a = x1 - x0 + g * x1;
    b = x3 - x0 + h * x3;
    c = x0;
    d = y1 - y0 + g * y1;
    e = y3 - y0 + h * y3;
    f = y0;
  }

  const A = e - f * h;
  const B = c * h - b;
  const C = b * f - c * e;
  const D = f * g - d;
  const E = a - c * g;
  const F = c * d - a * f;
  const G = d * h - e * g;
  const H_coeff = b * g - a * h;
  const I = a * e - b * d;

  return function (x, y) {
    const w = G * x + H_coeff * y + I;
    if (Math.abs(w) < 1e-10) return null;
    return {
      u: (A * x + B * y + C) / w,
      v: (D * x + E * y + F) / w
    };
  };
}

function getMaskBoundingBox(ctx) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h).data;
  } catch (e) {
    return { minX: 0, maxX: w, minY: 0, maxY: h };
  }

  let minX = w, maxX = 0, minY = h, maxY = 0;
  let found = false;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 5) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return { minX: 0, maxX: w, minY: 0, maxY: h };
  }

  return {
    minX: Math.max(0, minX),
    maxX: Math.min(w, maxX),
    minY: Math.max(0, minY),
    maxY: Math.min(h, maxY)
  };
}

// // LEFT WALL RENDERER - perspective homography for 3D look, full canvas scan for complete coverage
function renderLeftWall(
  ctx,
  patternCanvas,
  pxQuad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  rotationDeg,
  originalBottomY = null
) {
  const rW = roomWidth || ctx.canvas.width;
  const rH = roomHeight || ctx.canvas.height;

  const contour = getWallContour(ctx);
  if (!contour) return;

  // Fetch the mask pixels once and reuse them for both the top and bottom
  // edge scans below, instead of each column doing its own getImageData call.
  let maskImgData;
  try { maskImgData = ctx.getImageData(0, 0, rW, rH).data; } catch (_) { maskImgData = null; }
  const x_L = contour.minX;
  const x_R = contour.maxX;

  const lineTop = getRobustLine(maskImgData, rW, rH, contour.minX, contour.maxX, true);
  const lineBottom = getRobustLine(maskImgData, rW, rH, contour.minX, contour.maxX, false);
  const y_Lt = lineTop.m * x_L + lineTop.c;
  const y_Rt = lineTop.m * x_R + lineTop.c;
  const y_Lb = lineBottom.m * x_L + lineBottom.c;
  const y_Rb = lineBottom.m * x_R + lineBottom.c;

  // Build perspective quad: v=0 at top, v=1 at bottom
  const p0 = { x: x_L, y: y_Lt }; // top-left  (front)
  const p1 = { x: x_R, y: y_Rt }; // top-right (back)
  const p2 = { x: x_R, y: y_Rb }; // bottom-right (back)
  const p3 = { x: x_L, y: y_Lb }; // bottom-left  (front)
  const mapPoint = getQuadToUnitSquareHomography(p0, p1, p2, p3);

  const texW = patternCanvas.width;
  const texH = patternCanvas.height;

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = texW;
  textureCanvas.height = texH;
  const textureCtx = textureCanvas.getContext('2d');
  textureCtx.drawImage(patternCanvas, 0, 0);

  let textureData;
  try {
    textureData = textureCtx.getImageData(0, 0, texW, texH).data;
  } catch (err) {
    console.error('renderLeftWall: texture getImageData failed:', err);
    return;
  }

  let canvasData;
  try {
    canvasData = ctx.getImageData(0, 0, rW, rH).data;
  } catch (err) {
    console.error('renderLeftWall: canvas getImageData failed:', err);
    return;
  }

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = rW;
  outputCanvas.height = rH;
  const outputCtx = outputCanvas.getContext('2d');
  const outputImage = outputCtx.getImageData(0, 0, rW, rH);
  const outPixels = outputImage.data;

  const rX = repeatsX && repeatsX > 0 ? repeatsX : 1;
  const rY = repeatsY && repeatsY > 0 ? repeatsY : 1;

  // Rotation setup
  let cos = 1, sin = 0;
  const hasRotation = Math.abs(rotationDeg) > 0.01;
  if (hasRotation) {
    const rad = (rotationDeg * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  // Full canvas scan — mask alpha is the sole gate
  for (let y = 0; y < rH; y++) {
    for (let x = 0; x < rW; x++) {
      const idx = (y * rW + x) * 4;
      const canvasAlpha = canvasData[idx + 3];
      if (canvasAlpha < 5) continue;

      const uv = mapPoint(x, y);
      if (!uv) continue;

      let uRaw = uv.u;
      // Anchoring to floor: v=0 at floor, v=1 at ceiling
      let vRaw = 1 - uv.v;

      if (uRaw < -0.2 || uRaw > 1.2 || vRaw < -1.0 || vRaw > 2.0) continue;

      if (originalBottomY && x >= 0 && x < originalBottomY.length) {
        const span = contour.maxX - contour.minX || 1;
        const shiftY = 20 + (25 - 20) * ((x - contour.minX) / span);
        if (y > originalBottomY[x] + shiftY + 25) continue;
      }

      if (hasRotation) {
        const uRot = uRaw - 0.5;
        const vRot = vRaw - 0.5;
        uRaw = uRot * cos - vRot * sin + 0.5;
        vRaw = uRot * sin + vRot * cos + 0.5;
      }

      // Align pattern to 0 at the back corner (uRaw = 1)
      const u = ((((uRaw - 1) * rX) % 1) + 1) % 1;
      const v = 1 - (((vRaw * rY) % 1) + 1) % 1;

      const tx = Math.min(Math.max(0, Math.floor(u * texW)), texW - 1);
      const ty = Math.min(Math.max(0, Math.floor(v * texH)), texH - 1);
      const srcIdx = (ty * texW + tx) * 4;

      const texAlpha = textureData[srcIdx + 3];
      if (texAlpha < 5) continue;

      outPixels[idx] = textureData[srcIdx];
      outPixels[idx + 1] = textureData[srcIdx + 1];
      outPixels[idx + 2] = textureData[srcIdx + 2];
      outPixels[idx + 3] = Math.min(canvasAlpha, texAlpha);
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.restore();
}

// RIGHT WALL RENDERER - perspective homography for 3D look, full canvas scan for complete coverage
function renderRightWall(ctx, patternCanvas, pxQuad, roomWidth, roomHeight, repeatsX, repeatsY, rotationDeg, originalBottomY = null) {
  const rW = roomWidth || ctx.canvas.width;
  const rH = roomHeight || ctx.canvas.height;

  const contour = getWallContour(ctx);
  if (!contour) return;

  // Fetch the mask pixels once and reuse them for both the top and bottom
  // edge scans below, instead of each column doing its own getImageData call.
  let maskImgData;
  try { maskImgData = ctx.getImageData(0, 0, rW, rH).data; } catch (_) { maskImgData = null; }
  const x_L = contour.minX;
  const x_R = contour.maxX;

  const lineTop = getRobustLine(maskImgData, rW, rH, contour.minX, contour.maxX, true);
  const lineBottom = getRobustLine(maskImgData, rW, rH, contour.minX, contour.maxX, false);
  const y_Lt = lineTop.m * x_L + lineTop.c;
  const y_Rt = lineTop.m * x_R + lineTop.c;
  const y_Lb = lineBottom.m * x_L + lineBottom.c;
  const y_Rb = lineBottom.m * x_R + lineBottom.c;

  // Build perspective quad: v=0 at top, v=1 at bottom
  const p0 = { x: x_R, y: y_Rt }; // top-right (front)
  const p1 = { x: x_L, y: y_Lt }; // top-left  (back)
  const p2 = { x: x_L, y: y_Lb }; // bottom-left (back)
  const p3 = { x: x_R, y: y_Rb }; // bottom-right (front)
  const mapPoint = getQuadToUnitSquareHomography(p0, p1, p2, p3);

  const texW = patternCanvas.width;
  const texH = patternCanvas.height;

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = texW;
  textureCanvas.height = texH;
  const textureCtx = textureCanvas.getContext('2d');
  textureCtx.drawImage(patternCanvas, 0, 0);

  let textureData;
  try {
    textureData = textureCtx.getImageData(0, 0, texW, texH).data;
  } catch (err) {
    console.error('renderRightWall: texture getImageData failed:', err);
    return;
  }

  let canvasData;
  try {
    canvasData = ctx.getImageData(0, 0, rW, rH).data;
  } catch (err) {
    console.error('renderRightWall: canvas getImageData failed:', err);
    return;
  }

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = rW;
  outputCanvas.height = rH;
  const outputCtx = outputCanvas.getContext('2d');
  const outputImage = outputCtx.getImageData(0, 0, rW, rH);
  const outPixels = outputImage.data;

  const rX = repeatsX && repeatsX > 0 ? repeatsX : 1;
  const rY = repeatsY && repeatsY > 0 ? repeatsY : 1;

  // Align to center wall: calculate uOffset at the back corner (left edge of right wall, x_L)
  const D_wall = calculateSideWallDepth(pxQuad, rW, rH, 'right', ctx);
  const cx = rW / 2;
  const x_back = x_L;
  const h_back = y_Lb - y_Lt;
  const W_center = 2 * Math.abs(x_back - cx) * (3048 / Math.max(1, h_back));
  const uOffset = D_wall > 0 ? rX * (W_center / D_wall) : 0;

  // Rotation setup
  let cos = 1, sin = 0;
  const hasRotation = Math.abs(rotationDeg) > 0.01;
  if (hasRotation) {
    const rad = (rotationDeg * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  // Full canvas scan — mask alpha is the sole gate
  for (let y = 0; y < rH; y++) {
    for (let x = 0; x < rW; x++) {
      const idx = (y * rW + x) * 4;
      const canvasAlpha = canvasData[idx + 3];
      if (canvasAlpha < 5) continue;

      const uv = mapPoint(x, y);
      if (!uv) continue;

      let uRaw = uv.u;
      // Anchoring to floor: v=0 at floor, v=1 at ceiling
      let vRaw = 1 - uv.v;

      if (uRaw < -0.2 || uRaw > 1.2 || vRaw < -1.0 || vRaw > 2.0) continue;

      if (originalBottomY && x >= 0 && x < originalBottomY.length) {
        const span = contour.maxX - contour.minX || 1;
        const shiftY = 25 + (20 - 25) * ((x - contour.minX) / span);
        if (y > originalBottomY[x] + shiftY + 25) continue;
      }

      if (hasRotation) {
        const uRot = uRaw - 0.5;
        const vRot = vRaw - 0.5;
        uRaw = uRot * cos - vRot * sin + 0.5;
        vRaw = uRot * sin + vRot * cos + 0.5;
      }

      // Align pattern to start at uOffset at the back corner (uRaw = 1)
      const u = ((((uOffset + (1 - uRaw) * rX) % 1) + 1) % 1);
      const v = 1 - (((vRaw * rY) % 1) + 1) % 1;

      const tx = Math.min(Math.max(0, Math.floor(u * texW)), texW - 1);
      const ty = Math.min(Math.max(0, Math.floor(v * texH)), texH - 1);
      const srcIdx = (ty * texW + tx) * 4;

      const texAlpha = textureData[srcIdx + 3];
      if (texAlpha < 5) continue;

      outPixels[idx] = textureData[srcIdx];
      outPixels[idx + 1] = textureData[srcIdx + 1];
      outPixels[idx + 2] = textureData[srcIdx + 2];
      outPixels[idx + 3] = Math.min(canvasAlpha, texAlpha);
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.restore();
}

// FIXED: CENTER WALL RENDERER - Proper tile alignment
function renderCenterWall(ctx, patternCanvas, minX, minY, quadWidth, quadHeight, rW, rH, repeatsX, repeatsY, originalBottomY = null) {
  const texW = patternCanvas.width;
  const texH = patternCanvas.height;

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = texW;
  textureCanvas.height = texH;
  const textureCtx = textureCanvas.getContext('2d');
  textureCtx.drawImage(patternCanvas, 0, 0);

  let textureData;
  try {
    textureData = textureCtx.getImageData(0, 0, texW, texH).data;
  } catch (_) {
    const pattern = ctx.createPattern(patternCanvas, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(minX, minY, quadWidth, quadHeight);
    }
    return;
  }

  let canvasData;
  try {
    canvasData = ctx.getImageData(0, 0, rW, rH).data;
  } catch (_) {
    const pattern = ctx.createPattern(patternCanvas, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(minX, minY, quadWidth, quadHeight);
    }
    return;
  }

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = rW;
  outputCanvas.height = rH;
  const outputCtx = outputCanvas.getContext('2d');
  const outputImage = outputCtx.getImageData(0, 0, rW, rH);
  const outPixels = outputImage.data;

  // Lock tiles to the physical quad to maintain stable scale and position
  const wallMinX = minX;
  const wallMinY = minY;
  const wallW = Math.max(1, quadWidth);
  const wallH = Math.max(1, quadHeight);

  const rX = repeatsX && repeatsX > 0 ? repeatsX : 1;
  const rY = repeatsY && repeatsY > 0 ? repeatsY : 1;

  for (let y = 0; y < rH; y++) {
    for (let x = 0; x < rW; x++) {
      const canvasAlpha = canvasData[(y * rW + x) * 4 + 3];
      if (canvasAlpha < 5) continue;

      if (originalBottomY && x >= 0 && x < originalBottomY.length) {
        if (y > originalBottomY[x] + 25) continue; // Shift down by 25px to cover skirting gap
      }

      // Anchoring to floor: vNorm=0 at floor, vNorm=1 at ceiling
      const uNorm = (x - wallMinX) / wallW;
      const vNorm = 1 - (y - wallMinY) / wallH;

      const u = (((uNorm * rX) % 1) + 1) % 1;
      const v = 1 - (((vNorm * rY) % 1) + 1) % 1;

      const tx = Math.min(Math.floor(u * texW), texW - 1);
      const ty = Math.min(Math.floor(v * texH), texH - 1);
      const srcIdx = (ty * texW + tx) * 4;

      const texAlpha = textureData[srcIdx + 3];
      if (texAlpha < 5) continue;

      const dst = (y * rW + x) * 4;
      outPixels[dst] = textureData[srcIdx];
      outPixels[dst + 1] = textureData[srcIdx + 1];
      outPixels[dst + 2] = textureData[srcIdx + 2];
      outPixels[dst + 3] = Math.min(canvasAlpha, texAlpha);
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.restore();
}

function renderFloorProper(
  ctx,
  patternCanvas,
  quad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY
) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  if (!pxQuad) return;
  const [p0, p1, p2, p3] = pxQuad;

  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = patternCanvas.width;
  textureCanvas.height = patternCanvas.height;
  const textureCtx = textureCanvas.getContext("2d");
  textureCtx.drawImage(patternCanvas, 0, 0);

  let textureData;
  try {
    textureData = textureCtx.getImageData(0, 0, patternCanvas.width, patternCanvas.height).data;
  } catch (err) {
    console.error('renderFloorProper: getImageData failed:', err);
    const pattern = ctx.createPattern(patternCanvas, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, roomWidth, roomHeight);
      ctx.restore();
    }
    return;
  }

  let canvasData;
  try {
    canvasData = ctx.getImageData(0, 0, roomWidth, roomHeight).data;
  } catch (err) {
    console.error('renderFloorProper: getImageData (canvas) failed:', err);
    return;
  }

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = roomWidth;
  outputCanvas.height = roomHeight;
  const outputCtx = outputCanvas.getContext("2d");
  const outputImage = outputCtx.getImageData(0, 0, roomWidth, roomHeight);
  const outPixels = outputImage.data;

  let minY = roomHeight, maxY = 0;
  for (let y = 0; y < roomHeight; y++) {
    for (let x = 0; x < roomWidth; x++) {
      const alpha = canvasData[(y * roomWidth + x) * 4 + 3];
      if (alpha > 10) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minY >= maxY) return;

  const mapPoint = getQuadToUnitSquareHomography(p0, p1, p2, p3);

  const texW = patternCanvas.width;
  const texH = patternCanvas.height;
  const rX = repeatsX && repeatsX > 0 ? repeatsX : 1;
  const rY = repeatsY && repeatsY > 0 ? repeatsY : 1;

  for (let y = minY; y <= maxY; y++) {
    if (y < 0 || y >= roomHeight) continue;
    for (let x = 0; x < roomWidth; x++) {
      const idx = (y * roomWidth + x) * 4;
      const canvasAlpha = canvasData[idx + 3];
      if (canvasAlpha < 5) continue;

      const uv = mapPoint(x, y);
      if (!uv) continue;

      const u = (((uv.u * rX) % 1) + 1) % 1;
      const v = 1 - (((uv.v * rY) % 1) + 1) % 1;

      const tx = Math.min(Math.floor(u * texW), texW - 1);
      const ty = Math.min(Math.floor(v * texH), texH - 1);
      const srcIdx = (ty * texW + tx) * 4;
      const texAlpha = textureData[srcIdx + 3];

      if (texAlpha < 5) continue;

      outPixels[idx] = textureData[srcIdx];
      outPixels[idx + 1] = textureData[srcIdx + 1];
      outPixels[idx + 2] = textureData[srcIdx + 2];
      outPixels[idx + 3] = Math.min(canvasAlpha, texAlpha);
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);

  ctx.save();
  ctx.clearRect(0, 0, roomWidth, roomHeight);
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.restore();
}


function renderWallWithOrientation(
  ctx,
  patternCanvas,
  quad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  layout = 'straight',
  rotationDeg = 0,
  surfaceId = null,
  originalBottomY = null
) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  if (!pxQuad) return;

  const [p0, p1, p2, p3] = pxQuad;
  const orientation = detectWallOrientation(quad, roomWidth, surfaceId);

  const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
  const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
  const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
  const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);
  const quadWidth = maxX - minX;
  const quadHeight = maxY - minY;

  if (orientation === 'left') {
    renderLeftWall(ctx, patternCanvas, pxQuad, roomWidth, roomHeight, repeatsX, repeatsY, rotationDeg, originalBottomY);
  } else if (orientation === 'right') {
    renderRightWall(ctx, patternCanvas, pxQuad, roomWidth, roomHeight, repeatsX, repeatsY, rotationDeg, originalBottomY);
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);

    // Extrapolate left and right edges to the bottom of the room
    const rightSlopeX = (p2.y !== p1.y) ? (p2.x - p1.x) / (p2.y - p1.y) : 0;
    const rightBottomX = p1.x + rightSlopeX * (roomHeight - p1.y);

    const leftSlopeX = (p3.y !== p0.y) ? (p3.x - p0.x) / (p3.y - p0.y) : 0;
    const leftBottomX = p0.x + leftSlopeX * (roomHeight - p0.y);

    ctx.lineTo(rightBottomX, roomHeight);
    ctx.lineTo(leftBottomX, roomHeight);
    ctx.closePath();
    ctx.clip();

    // Use contour of the center wall mask to define the scale boundary
    const contour = getWallContour(ctx);
    let useMinX = minX;
    let useMinY = minY;
    let useWidth = quadWidth;
    let useHeight = quadHeight;
    if (contour) {
      useMinX = contour.minX;
      useMinY = contour.minY;
      useWidth = contour.width;
      useHeight = contour.height;
    }

    renderCenterWall(ctx, patternCanvas, useMinX, useMinY, useWidth, useHeight, roomWidth, roomHeight, repeatsX, repeatsY, originalBottomY);
    ctx.restore();
  }
}

export function drawPatternIntoQuad(
  ctx,
  {
    patternCanvas,
    quad,
    roomWidth,
    roomHeight,
    repeatsX,
    repeatsY,
    subdivisions = 16,
    layout = "straight",
    rotationDeg = 0,
    isFloor = false,
    surfaceId = null,
    originalBottomY = null,
  }
) {
  if (!quad || quad.length < 4) return;
  if (!patternCanvas || !patternCanvas.width || !patternCanvas.height) return;

  if (isFloor) {
    renderFloorProper(ctx, patternCanvas, quad, roomWidth, roomHeight, repeatsX, repeatsY);
  } else {
    renderWallWithOrientation(ctx, patternCanvas, quad, roomWidth, roomHeight, repeatsX, repeatsY, layout, rotationDeg, surfaceId, originalBottomY);
  }
}