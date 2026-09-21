// textureMapper.js - FIXED FLOOR RENDERING WITH TRUE 3D PERSPECTIVE

import { toTileDimensionMm, parseTileSizeMm } from '../../../utils/tileUtils';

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

function parseGroutColor(colorStr) {
  if (!colorStr) return { r: 208, g: 208, b: 208 };
  if (colorStr.startsWith('#')) {
    const hex = colorStr.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
      };
    } else if (hex.length >= 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
  }
  return { r: 208, g: 208, b: 208 };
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
    width: 3200,
    height: 2400,
  },
};

function parseTileDimensionPair(tileSizeMm, defaultVal = 600) {
  const parsed = parseTileSizeMm(tileSizeMm);
  const w = parsed?.width && parsed.width > 0 ? parsed.width : defaultVal;
  const h = parsed?.height && parsed.height > 0 ? parsed.height : defaultVal;
  return { width: w, height: h };
}

function normalizeTileDimensionToMm(value) {
  const parsed = parseTileSizeMm(value);
  if (parsed?.width && parsed.width > 0) return parsed.width;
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

function reconstructSideWallQuad(contour, rW, rH, orientation, maskImgData, ctx, centerWallTopYAtCorner = null, centerWallBottomYAtCorner = null) {
  let x_corner;
  let y_corner_top = centerWallTopYAtCorner;
  let y_corner_bottom = centerWallBottomYAtCorner;

  if (orientation === 'left') {
    if (typeof window !== 'undefined' && window.__surfaceManager) {
      const centerSurf = Array.from(window.__surfaceManager.surfaces.values()).find(s =>
        s.id && (s.id.toLowerCase().includes('center') || s.id.toLowerCase().includes('main'))
      );
      if (centerSurf && centerSurf.mask) {
        const cCtx = centerSurf.mask.getContext ? centerSurf.mask.getContext('2d') : null;
        if (cCtx) {
          const cContour = getWallContour(cCtx);
          if (cContour && cContour.minX > 50 && cContour.minX < rW * 0.5) {
            x_corner = cContour.minX;
          }
        }
      }
    }

    if (!x_corner || !Number.isFinite(x_corner)) {
      if (contour && contour.maxX > rW * 0.15 && contour.maxX < rW * 0.45) {
        x_corner = contour.maxX;
      } else {
        x_corner = Math.round(rW * 0.28);
      }
    }
  } else {
    if (typeof window !== 'undefined' && window.__surfaceManager) {
      const centerSurf = Array.from(window.__surfaceManager.surfaces.values()).find(s =>
        s.id && (s.id.toLowerCase().includes('center') || s.id.toLowerCase().includes('main'))
      );
      if (centerSurf && centerSurf.mask) {
        const cCtx = centerSurf.mask.getContext ? centerSurf.mask.getContext('2d') : null;
        if (cCtx) {
          const cContour = getWallContour(cCtx);
          if (cContour && cContour.maxX > rW * 0.5 && cContour.maxX < rW - 50) {
            x_corner = cContour.maxX;
          }
        }
      }
    }

    if (!x_corner || !Number.isFinite(x_corner)) {
      if (contour && contour.minX > rW * 0.55 && contour.minX < rW * 0.85) {
        x_corner = contour.minX;
      } else {
        x_corner = Math.round(rW * 0.72);
      }
    }
  }

  if (y_corner_top === null || !Number.isFinite(y_corner_top)) {
    if (maskImgData) {
      y_corner_top = getWallTopEdgeInRange(maskImgData, rW, rH, x_corner - 5, x_corner + 5);
    }
    if ((y_corner_top === null || !Number.isFinite(y_corner_top)) && contour) {
      y_corner_top = contour.minY;
    }
    if (y_corner_top === null || !Number.isFinite(y_corner_top)) {
      y_corner_top = Math.round(rH * 0.12);
    }
  }

  // Ensure y_corner_bottom is at the true structural floor line (at least 70% of canvas height)
  // so floating vanities/cabinets do not pull the bottom quad corner above the floor line.
  if (y_corner_bottom === null || !Number.isFinite(y_corner_bottom) || y_corner_bottom < rH * 0.70) {
    let detectedFloorY = null;
    if (typeof window !== 'undefined' && window.__surfaceManager) {
      const floorSurf = Array.from(window.__surfaceManager.surfaces.values()).find(s => {
        const raw = `${s.id} ${s.label} ${s.type}`.toLowerCase();
        return raw.includes('floor');
      });
      if (floorSurf && floorSurf.mask) {
        const fCtx = floorSurf.mask.getContext ? floorSurf.mask.getContext('2d') : null;
        if (fCtx) {
          try {
            const fData = fCtx.getImageData(0, 0, rW, rH).data;
            const targetX = Math.max(0, Math.min(rW - 1, Math.round(x_corner)));
            for (let y = 0; y < rH; y++) {
              if (fData[(y * rW + targetX) * 4 + 3] > 10) {
                detectedFloorY = y;
                break;
              }
            }
          } catch (_) { }
        }
      }
    }
    if (detectedFloorY !== null && Number.isFinite(detectedFloorY) && detectedFloorY > rH * 0.5) {
      y_corner_bottom = detectedFloorY;
    } else {
      y_corner_bottom = Math.round(rH * 0.78);
    }
  }

  if (y_corner_bottom <= y_corner_top + 30) {
    y_corner_top = Math.round(rH * 0.12);
    y_corner_bottom = Math.round(rH * 0.78);
  }

  if (orientation === 'left') {
    return {
      p0: { x: 0, y: 0 },
      p1: { x: x_corner, y: y_corner_top },
      p2: { x: x_corner, y: y_corner_bottom },
      p3: { x: 0, y: rH },
    };
  } else {
    return {
      p0: { x: x_corner, y: y_corner_top },
      p1: { x: rW, y: 0 },
      p2: { x: rW, y: rH },
      p3: { x: x_corner, y: y_corner_bottom },
    };
  }
}

function calculateSideWallDepth(quad, roomWidth, roomHeight, orientation, ctx) {
  const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
  const rH = roomHeight || (ctx ? ctx.canvas.height : 768);
  const pxQuad = quadToPixels(quad, rW, rH);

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

    const sideQuad = reconstructSideWallQuad(contour, rW, rH, orientation, repeatsMaskImgData, ctx);
    if (orientation === 'left') {
      h_front = Math.abs(sideQuad.p3.y - sideQuad.p0.y);
      h_back = Math.abs(sideQuad.p2.y - sideQuad.p1.y);
    } else {
      h_front = Math.abs(sideQuad.p2.y - sideQuad.p1.y);
      h_back = Math.abs(sideQuad.p3.y - sideQuad.p0.y);
    }
  } else if (pxQuad && pxQuad.length >= 4) {
    const [ap0, ap1, ap2, ap3] = pxQuad;
    x_L = Math.min(ap0.x, ap1.x, ap2.x, ap3.x);
    x_R = Math.max(ap0.x, ap1.x, ap2.x, ap3.x);
    if (orientation === 'left') {
      h_front = Math.abs(ap3.y - ap0.y);
      h_back = Math.abs(ap2.y - ap1.y);
    } else {
      h_front = Math.abs(ap2.y - ap1.y);
      h_back = Math.abs(ap3.y - ap0.y);
    }
  }

  if (h_front <= 0) h_front = rH * 0.8;
  if (h_back <= 0) h_back = rH * 0.6;

  const H = DEFAULT_SURFACE_SIZE_MM.wall.height; // 3048 mm
  const f = rW * 0.866;

  const x_front = orientation === 'left' ? x_L : x_R;
  const x_back = orientation === 'left' ? x_R : x_L;
  const cx = rW / 2;
  const ratio_front = (x_front - cx) / Math.max(1, h_front);
  const ratio_back = (x_back - cx) / Math.max(1, h_back);
  const diff_inv_h = 1 / Math.max(1, h_back) - 1 / Math.max(1, h_front);

  let D_wall = H * Math.sqrt(
    (ratio_back - ratio_front) ** 2 +
    (f * diff_inv_h) ** 2
  );

  const w_screen = Math.max(1, x_R - x_L);
  const h_avg = Math.max(1, (h_front + h_back) / 2);
  const h_full_wall = Math.max(h_avg, rH * 0.55);
  const W_flat = w_screen * (H / h_full_wall);

  if (!Number.isFinite(D_wall) || D_wall <= 0) {
    D_wall = W_flat * 1.1;
  }

  const minD = W_flat * 0.9;
  const maxD = W_flat * 1.35; // Max perspective expansion factor for natural tile shapes
  return Math.max(minD, Math.min(maxD, D_wall));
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
  category = null,
}) {
  const kind = resolveSurfaceType(surfaceType);
  const orientation = detectWallOrientation(quad, roomWidth, surfaceId);
  const tileDim = parseTileDimensionPair(tileSizeMm, 600);
  const isCenterWall = orientation === 'center' || (surfaceId && surfaceId.toLowerCase().includes('center'));
  const isBathroom = category === 'bathroom' || (surfaceId && surfaceId.toLowerCase().includes('bath'));
  const is300x450 = (Math.min(tileDim.width, tileDim.height) === 300 && Math.max(tileDim.width, tileDim.height) === 450);

  if (layout === 'row' && rowCount === 1 && columnCount === 1) {
    if (kind === 'wall') {
      const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
      const rH = roomHeight || (ctx ? ctx.canvas.height : 768);
      if (orientation === 'left' || orientation === 'right') {
        let w_center_screen = null;
        if (typeof window !== 'undefined' && window.__surfaceManager) {
          for (const [id, s] of window.__surfaceManager.surfaces.entries()) {
            const lowerId = id.toLowerCase();
            if (lowerId.includes('center') || lowerId.includes('main')) {
              if (s.mask) {
                const cCtx = s.mask.getContext ? s.mask.getContext('2d') : null;
                if (cCtx) {
                  const cContour = getWallContour(cCtx);
                  if (cContour && cContour.width > 50) {
                    w_center_screen = cContour.width;
                    break;
                  }
                }
              }
            }
          }
        }

        const contour = ctx ? getWallContour(ctx) : null;
        const w_side_screen = contour ? contour.width : (rW * 0.25);
        if (w_center_screen && w_side_screen > 10) {
          const relativeScale = (w_side_screen / w_center_screen) * 1.12;
          return { x: clamp(relativeScale, 0.15, 0.75), y: 1 };
        }

        const D_wall = calculateSideWallDepth(quad, rW, rH, orientation, ctx);
        return { x: D_wall / 5486, y: 1 };
      } else {
        const pxQuad = quadToPixels(quad, rW, rH);
        const bounds = polygonBounds(pxQuad);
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
        let W_center = useWidth * (physicalHeight / Math.max(1, useHeight));
        if (isCenterWall && (isBathroom || is300x450)) {
          // Bathroom center wall calibration: render 10 tiles horizontally for 300x450 (300mm tile width)
          const tileW = Math.min(tileDim.width, tileDim.height) === 300 ? 300 : tileDim.width;
          W_center = 10 * tileW;
        }
        return { x: W_center / 5486, y: 1 };
      }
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
          let repeatsMaskImgData;
          try { repeatsMaskImgData = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data; } catch (_) { repeatsMaskImgData = null; }
          const sideQuad = reconstructSideWallQuad(contour, rW, rH, orientation, repeatsMaskImgData, ctx);
          if (orientation === 'left') {
            activeQuad = [sideQuad.p0, sideQuad.p1, sideQuad.p2, sideQuad.p3];
          } else {
            activeQuad = [sideQuad.p0, sideQuad.p1, sideQuad.p2, sideQuad.p3];
          }
        }
      }

      const [ap0, ap1, ap2, ap3] = activeQuad;
      const h_front = orientation === 'left' ? Math.abs(ap3.y - ap0.y) : Math.abs(ap2.y - ap1.y);
      const h_back = orientation === 'left' ? Math.abs(ap2.y - ap1.y) : Math.abs(ap3.y - ap0.y);

      const bounds = polygonBounds(activeQuad);
      const w_screen = bounds.width;

      const effectiveHeight = Math.max(h_front, h_back);

      const rawW = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.width ?? 600));
      const rawH = Math.max(1, normalizeTileDimensionToMm(tileSizeMm?.height ?? 600));
      const sizeW = Math.max(rawW, rawH);
      const sizeH = Math.min(rawW, rawH);

      let effectiveSizeW = sizeW;
      let effectiveSizeH = sizeH;
      if (patternWidth > 0 && patternHeight > 0) {
        const texAspect = (patternWidth < patternHeight)
          ? patternHeight / patternWidth
          : patternWidth / patternHeight;
        const tileAspect = sizeW / sizeH;
        if (Number.isFinite(texAspect) && texAspect > 0 && Number.isFinite(tileAspect) && tileAspect > 0) {
          const correction = texAspect / tileAspect;
          effectiveSizeW = sizeW * correction;
        }
      }

      const D_wall = calculateSideWallDepth(quad, rW, rH, orientation, ctx);
      const physical = {
        width: D_wall,
        height: DEFAULT_SURFACE_SIZE_MM.wall.height,
      };

      let x = physical.width / effectiveSizeW;
      let y = physical.height / effectiveSizeH;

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
          const tile_aspect = effectiveSizeW / effectiveSizeH;
          const physical_aspect = physical.width / physical.height;
          x = Math.max(1, y * (physical_aspect / tile_aspect));
        }
      } else {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          const sizeScaleX = 600 / effectiveSizeW;
          const sizeScaleY = 600 / effectiveSizeH;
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

      const maxRepeatsX = 5.5;
      const maxRepeatsY = 4.5;
      x = clamp(x, 0.8, maxRepeatsX);
      y = clamp(y, 0.8, maxRepeatsY);

      return { x, y };
    }
  }

  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  const bounds = polygonBounds(pxQuad);
  const rawW = Math.max(1, tileDim.width);
  const rawH = Math.max(1, tileDim.height);
  const sizeW = (kind === 'wall' && !is300x450) ? Math.max(rawW, rawH) : rawW;
  const sizeH = (kind === 'wall' && !is300x450) ? Math.min(rawW, rawH) : rawH;

  let effectiveSizeW = sizeW;
  let effectiveSizeH = sizeH;

  if (patternWidth > 0 && patternHeight > 0) {
    const texAspect = patternWidth / patternHeight;
    const tileAspect = sizeW / sizeH;
    if (Number.isFinite(texAspect) && texAspect > 0 && Number.isFinite(tileAspect) && tileAspect > 0) {
      if (kind === 'floor') {
        effectiveSizeW = sizeW;
        effectiveSizeH = sizeW / texAspect;
      } else {
        const correction = (kind === 'wall' && patternWidth < patternHeight)
          ? patternHeight / patternWidth
          : texAspect;
        const scale = correction / tileAspect;
        effectiveSizeW = sizeW * scale;
      }
    }
  }

  let physical = DEFAULT_SURFACE_SIZE_MM[kind] || DEFAULT_SURFACE_SIZE_MM.wall;
  if (kind === 'floor') {
    let W_floor = ROOM_CALIBRATION_FT.horizontalSpan * FT_TO_MM; // 5486.4 mm (18 ft)
    let D_floor = 4800; // mm reference floor depth (15.7 ft)

    if (pxQuad && pxQuad.length >= 4) {
      const [p0, p1, p2, p3] = pxQuad;
      const w_top = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const w_bottom = Math.hypot(p2.x - p3.x, p2.y - p3.y);
      const h_screen = Math.max(1, Math.max(p3.y, p2.y) - Math.min(p0.y, p1.y));

      if (w_top > 0 && w_bottom > 0) {
        const rW = roomWidth || (ctx ? ctx.canvas.width : 1024);
        const f = rW * 0.866;
        const diff_inv_w = (1 / Math.max(1, w_top)) - (1 / Math.max(1, w_bottom));
        const D_calc = W_floor * f * diff_inv_w;
        if (Number.isFinite(D_calc) && D_calc > 1500) {
          D_floor = Math.max(3000, Math.min(10000, D_calc));
        } else {
          const w_avg = (w_top + w_bottom) / 2;
          D_floor = Math.max(3500, W_floor * (h_screen / w_avg) * 3.5);
        }
      }
    }

    physical = {
      width: W_floor,
      height: D_floor,
    };
  } else if (kind === 'wall' && orientation === 'center') {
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
    let W_center = useWidth * (physicalHeight / Math.max(1, useHeight));
    if (isCenterWall && (isBathroom || is300x450)) {
      const tileW = Math.min(tileDim.width, tileDim.height) === 300 ? 300 : tileDim.width;
      W_center = 10 * tileW;
    }
    physical = {
      width: W_center,
      height: physicalHeight,
    };
  }

  if (aspectRatioCalibrate && Number.isFinite(roomWidth) && Number.isFinite(roomHeight) && roomHeight > 0) {
    const mmPerPx = physical.height / roomHeight;
    physical.width = mmPerPx * roomWidth;
  }

  let x = physical.width / effectiveSizeW;
  let y = physical.height / effectiveSizeH;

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

  // Ensure tile repeats stay within natural human room scale matching target reference render
  const maxRepeatsX = kind === 'floor' ? 5 : (isCenterWall && (isBathroom || is300x450) ? 14 : 6);
  const maxRepeatsY = kind === 'floor' ? 4.5 : 4.5;

  x = clamp(x, 1, maxRepeatsX);
  y = clamp(y, 1, maxRepeatsY);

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

  const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
  const cy = (p0.y + p1.y + p2.y + p3.y) / 4;
  const wCenter = G * cx + H_coeff * cy + I;
  const detSign = wCenter < 0 ? -1 : 1;

  const A_s = A * detSign;
  const B_s = B * detSign;
  const C_s = C * detSign;
  const D_s = D * detSign;
  const E_s = E * detSign;
  const F_s = F * detSign;
  const G_s = G * detSign;
  const H_s = H_coeff * detSign;
  const I_s = I * detSign;

  // A quad projective mapping is non-singular across unit square [0,1]^2
  // iff w = g*u + h*v + 1 > 0 at all 4 corners:
  const w0 = 1;
  const w1 = g + 1;
  const w2 = g + h + 1;
  const w3 = h + 1;

  const isValid = w0 > 0.001 && w1 > 0.001 && w2 > 0.001 && w3 > 0.001;

  const mapFn = function (x, y) {
    const w = G_s * x + H_s * y + I_s;
    if (w <= 0.001) return null; // Prevent zero-crossing / negative scale / singularity line
    return {
      u: (A_s * x + B_s * y + C_s) / w,
      v: (D_s * x + E_s * y + F_s) / w
    };
  };

  mapFn.isValid = isValid;
  return mapFn;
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

// ─────────────────────────────────────────────────────────────────────────────
// FLOOR CORNER DETECTION — auto-detect real perspective quad from mask pixels
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detect the four perspective corners of the floor region from a flat RGBA
 * pixel buffer (already read from the canvas).  Returns pixel-space points
 * ordered [topLeft, topRight, bottomRight, bottomLeft] — the same winding as
 * DEFAULT_FLOOR_QUAD — or null if the mask is degenerate.
 *
 * Algorithm:
 *   1. Scan top-to-bottom / bottom-to-top to find topY / bottomY.
 *   2. Within a small band at topY (far edge) find the leftmost / rightmost
 *      opaque column → narrows width at vanishing point.
 *   3. Within a small band at bottomY (near edge) find leftmost / rightmost
 *      opaque column → wider width at camera.
 *   4. Return the resulting trapezoid.
 *
 * A valid perspective floor produces a trapezoid wider at the bottom than at
 * the top, which is exactly what the homography needs to produce realistic
 * tile foreshortening.
 */
function detectFloorCornersFromMask(imgData, w, h) {
  let topY = null, bottomY = null;

  topScan:
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (imgData[(y * w + x) * 4 + 3] > 10) {
        topY = y;
        break topScan;
      }
    }
  }

  bottomScan:
  for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      if (imgData[(y * w + x) * 4 + 3] > 10) {
        bottomY = y;
        break bottomScan;
      }
    }
  }

  if (topY === null || bottomY === null || bottomY - topY < 20) return null;

  const targetBottomY = Math.max(bottomY, h - 1);

  // Realistic 3D room perspective top width: narrow vanishing point at back wall
  const topWidth = w * 0.28;
  const bottomWidth = w * 0.99;
  const cx = w / 2;

  const candidateQuad = [
    { x: cx - topWidth / 2, y: topY },             // p0 – top-left (far/vanishing edge)
    { x: cx + topWidth / 2, y: topY },             // p1 – top-right
    { x: cx + bottomWidth / 2, y: targetBottomY }, // p2 – bottom-right (near/camera edge)
    { x: cx - bottomWidth / 2, y: targetBottomY }, // p3 – bottom-left
  ];

  const homography = getQuadToUnitSquareHomography(...candidateQuad);
  if (!homography.isValid) return null;

  return candidateQuad;
}

// Helper: test whether (px, py) is inside the convex quad defined by four corners
// using the cross-product sign test on each edge (works for convex quads in CW or CCW order).
function isPointInConvexQuad(px, py, p0, p1, p2, p3) {
  function cross(ax, ay, bx, by, cx, cy) {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  }
  const pts = [p0, p1, p2, p3];
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = cross(a.x, a.y, b.x, b.y, px, py);
    if (c === 0) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}


// LEFT WALL RENDERER - True column-based 3D perspective mapping (vertical tile lines stay vertical, horizontal lines follow perspective slant)
function renderLeftWall(
  ctx,
  patternCanvas,
  pxQuad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  rotationDeg,
  originalBottomY = null,
  centerWallTopYAtCorner = null,
  centerWallBottomYAtCorner = null,
  layout = 'straight',
  tileSizeMm = { width: 600, height: 600 },
  groutSize = 0,
  groutColor = 'transparent'
) {
  const rW = roomWidth || ctx.canvas.width;
  const rH = roomHeight || ctx.canvas.height;

  const contour = getWallContour(ctx);
  if (!contour) return;

  let maskImgData;
  try { maskImgData = ctx.getImageData(0, 0, rW, rH).data; } catch (_) { maskImgData = null; }
  const quad = reconstructSideWallQuad(contour, rW, rH, 'left', maskImgData, ctx, centerWallTopYAtCorner, centerWallBottomYAtCorner);

  const x_corner = Math.max(10, quad.p1.x);
  const y_corner_top = (centerWallTopYAtCorner != null) ? centerWallTopYAtCorner : quad.p1.y;
  const y_corner_bottom = (centerWallBottomYAtCorner != null) ? centerWallBottomYAtCorner : quad.p2.y;

  const y_front_top = quad.p0 ? quad.p0.y : 0;
  const y_front_bottom = quad.p3 ? quad.p3.y : rH;

  const h_front = Math.max(20, y_front_bottom - y_front_top);
  const h_corner = Math.max(20, y_corner_bottom - y_corner_top);

  const invH_front = 1 / h_front;
  const invH_corner = 1 / h_corner;
  const invH_diff = invH_corner - invH_front;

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

  let cos = 1, sin = 0;
  let effectiveRotation = rotationDeg || 0;
  if (Math.abs(effectiveRotation) < 0.01 && patternCanvas && patternCanvas.width < patternCanvas.height) {
    effectiveRotation = 90;
  }
  const hasRotation = Math.abs(effectiveRotation) > 0.01;
  if (hasRotation) {
    const rad = (effectiveRotation * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  const startX = 0;
  const endX = Math.min(rW - 1, Math.max(Math.ceil(x_corner + rW * 0.05), contour.maxX));

  for (let x = startX; x <= endX; x++) {
    const t = clamp(x / Math.max(1, x_corner), 0, 1.10);
    const yTop = (1 - t) * y_front_top + t * y_corner_top;
    const yBot = (1 - t) * y_front_bottom + t * y_corner_bottom;
    const wallH = Math.max(1, yBot - yTop);

    // Expand top/bottom bounds by 10% overscan margin for 100% full ceiling-to-floor coverage
    const overdraw = wallH * 0.10;
    const yTopOver = yTop - overdraw;
    const yBotOver = yBot + overdraw;
    const wallHOver = yBotOver - yTopOver;

    const invH = 1 / wallH;
    let uRaw = Math.abs(invH_diff) > 1e-7 ? (invH_corner - invH) / invH_diff : (1 - t);

    const yStartColumn = 0;
    const yEndColumn = rH - 1;

    for (let y = yStartColumn; y <= yEndColumn; y++) {
      const idx = (y * rW + x) * 4;

      if (canvasData && canvasData[idx + 3] <= 10) {
        continue;
      }

      let vRaw = (y - yTopOver) / wallHOver;

      let uGrid = uRaw * rX;
      let vGrid = vRaw * rY;

      if (layout === 'brick' || layout === 'stagger') {
        const rowIndex = Math.floor(vGrid);
        if (rowIndex % 2 !== 0) {
          uGrid += 0.5;
        }
      }

      let uLocal = ((uGrid % 1) + 1) % 1;
      let vLocal = ((vGrid % 1) + 1) % 1;

      const useGrout = groutSize > 0 && !!groutColor && groutColor !== 'transparent' && groutColor !== 'none';
      const groutRGB = useGrout ? parseGroutColor(groutColor) : null;
      const groutFracX = useGrout ? Math.min(0.10, Math.max(0.004, (groutSize / (tileSizeMm?.width || 600)))) : 0;
      const groutFracY = useGrout ? Math.min(0.10, Math.max(0.004, (groutSize / (tileSizeMm?.height || 300)))) : 0;

      if (useGrout && (vLocal < groutFracY || uLocal < groutFracX)) {
        outPixels[idx] = groutRGB.r;
        outPixels[idx + 1] = groutRGB.g;
        outPixels[idx + 2] = groutRGB.b;
        outPixels[idx + 3] = 255;
        continue;
      }

      if (hasRotation) {
        const uRot = uLocal - 0.5;
        const vRot = vLocal - 0.5;
        uLocal = uRot * cos - vRot * sin + 0.5;
        vLocal = uRot * sin + vRot * cos + 0.5;
      }

      const u = ((uLocal % 1) + 1) % 1;
      const v = ((vLocal % 1) + 1) % 1;

      const uFull = u * (texW - 1);
      const vFull = v * (texH - 1);
      const u0 = Math.floor(uFull);
      const v0 = Math.floor(vFull);
      const u1 = Math.min(texW - 1, u0 + 1);
      const v1 = Math.min(texH - 1, v0 + 1);
      const du = uFull - u0;
      const dv = vFull - v0;

      const idx00 = (v0 * texW + u0) * 4;
      const idx10 = (v0 * texW + u1) * 4;
      const idx01 = (v1 * texW + u0) * 4;
      const idx11 = (v1 * texW + u1) * 4;

      const w00 = (1 - du) * (1 - dv);
      const w10 = du * (1 - dv);
      const w01 = (1 - du) * dv;
      const w11 = du * dv;

      const texAlpha = w00 * textureData[idx00 + 3] + w10 * textureData[idx10 + 3] + w01 * textureData[idx01 + 3] + w11 * textureData[idx11 + 3];
      if (texAlpha < 5) continue;

      outPixels[idx] = Math.round(w00 * textureData[idx00] + w10 * textureData[idx10] + w01 * textureData[idx01] + w11 * textureData[idx11]);
      outPixels[idx + 1] = Math.round(w00 * textureData[idx00 + 1] + w10 * textureData[idx10 + 1] + w01 * textureData[idx01 + 1] + w11 * textureData[idx11 + 1]);
      outPixels[idx + 2] = Math.round(w00 * textureData[idx00 + 2] + w10 * textureData[idx10 + 2] + w01 * textureData[idx01 + 2] + w11 * textureData[idx11 + 2]);
      outPixels[idx + 3] = 255;
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);

  const maskBuffer = document.createElement('canvas');
  maskBuffer.width = rW;
  maskBuffer.height = rH;
  const mCtx = maskBuffer.getContext('2d');
  mCtx.drawImage(ctx.canvas, 0, 0);

  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskBuffer, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// RIGHT WALL RENDERER - True column-based 3D perspective mapping (vertical tile lines stay vertical, horizontal lines follow perspective slant)
function renderRightWall(
  ctx,
  patternCanvas,
  pxQuad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  rotationDeg,
  originalBottomY = null,
  centerWallTopYAtCorner = null,
  centerWallBottomYAtCorner = null,
  layout = 'straight',
  tileSizeMm = { width: 600, height: 600 },
  groutSize = 0,
  groutColor = 'transparent'
) {
  const rW = roomWidth || ctx.canvas.width;
  const rH = roomHeight || ctx.canvas.height;

  const contour = getWallContour(ctx);
  if (!contour) return;

  let maskImgData;
  try { maskImgData = ctx.getImageData(0, 0, rW, rH).data; } catch (_) { maskImgData = null; }
  const quad = reconstructSideWallQuad(contour, rW, rH, 'right', maskImgData, ctx, centerWallTopYAtCorner, centerWallBottomYAtCorner);

  const x_corner = Math.min(rW - 10, quad.p0.x);
  const y_corner_top = (centerWallTopYAtCorner != null) ? centerWallTopYAtCorner : quad.p0.y;
  const y_corner_bottom = (centerWallBottomYAtCorner != null) ? centerWallBottomYAtCorner : quad.p3.y;

  const y_front_top = quad.p1 ? quad.p1.y : 0;
  const y_front_bottom = quad.p2 ? quad.p2.y : rH;

  const h_front = Math.max(20, y_front_bottom - y_front_top);
  const h_corner = Math.max(20, y_corner_bottom - y_corner_top);

  const invH_front = 1 / h_front;
  const invH_corner = 1 / h_corner;
  const invH_diff = invH_front - invH_corner;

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

  let cos = 1, sin = 0;
  let effectiveRotation = rotationDeg || 0;
  if (Math.abs(effectiveRotation) < 0.01 && patternCanvas && patternCanvas.width < patternCanvas.height) {
    effectiveRotation = 90;
  }
  const hasRotation = Math.abs(effectiveRotation) > 0.01;
  if (hasRotation) {
    const rad = (effectiveRotation * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  const startX = Math.max(0, Math.min(Math.floor(x_corner - rW * 0.04), contour.minX));
  const endX = rW - 1;

  for (let x = startX; x <= endX; x++) {
    const t = clamp((x - x_corner) / Math.max(1, rW - x_corner), -0.04, 1);
    const yTop = (1 - t) * y_corner_top + t * y_front_top;
    const yBot = (1 - t) * y_corner_bottom + t * y_front_bottom;
    const wallH = Math.max(1, yBot - yTop);

    // Expand top/bottom bounds by 10% overscan margin for 100% full ceiling-to-floor coverage
    const overdraw = wallH * 0.10;
    const yTopOver = yTop - overdraw;
    const yBotOver = yBot + overdraw;
    const wallHOver = yBotOver - yTopOver;

    const invH = 1 / wallH;
    let uRaw = Math.abs(invH_diff) > 1e-7 ? (invH - invH_corner) / invH_diff : t;
    const yStartColumn = 0;
    const yEndColumn = rH - 1;

    for (let y = yStartColumn; y <= yEndColumn; y++) {
      const idx = (y * rW + x) * 4;

      let vRaw = (y - yTopOver) / wallHOver;

      let uGrid = uRaw * rX;
      let vGrid = vRaw * rY;

      if (layout === 'brick' || layout === 'stagger') {
        const rowIndex = Math.floor(vGrid);
        if (rowIndex % 2 !== 0) {
          uGrid += 0.5;
        }
      }

      let uLocal = ((uGrid % 1) + 1) % 1;
      let vLocal = ((vGrid % 1) + 1) % 1;

      // ── Grout Joint Separation (Only drawn when groutSize > 0) ────────────
      const useGrout = groutSize > 0 && !!groutColor && groutColor !== 'transparent' && groutColor !== 'none';
      const groutRGB = useGrout ? parseGroutColor(groutColor) : null;
      const groutFracX = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.width || 600)))) : 0;
      const groutFracY = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.height || 600)))) : 0;

      if (useGrout && (vLocal < groutFracY || uLocal < groutFracX)) {
        outPixels[idx] = groutRGB.r;
        outPixels[idx + 1] = groutRGB.g;
        outPixels[idx + 2] = groutRGB.b;
        outPixels[idx + 3] = 255;
        continue;
      }

      if (hasRotation) {
        const uRot = uLocal - 0.5;
        const vRot = vLocal - 0.5;
        uLocal = uRot * cos - vRot * sin + 0.5;
        vLocal = uRot * sin + vRot * cos + 0.5;
      }

      const u = ((uLocal % 1) + 1) % 1;
      const v = ((vLocal % 1) + 1) % 1;

      const uFull = u * (texW - 1);
      const vFull = v * (texH - 1);
      const u0 = Math.floor(uFull);
      const v0 = Math.floor(vFull);
      const u1 = Math.min(texW - 1, u0 + 1);
      const v1 = Math.min(texH - 1, v0 + 1);
      const du = uFull - u0;
      const dv = vFull - v0;

      const idx00 = (v0 * texW + u0) * 4;
      const idx10 = (v0 * texW + u1) * 4;
      const idx01 = (v1 * texW + u0) * 4;
      const idx11 = (v1 * texW + u1) * 4;

      const w00 = (1 - du) * (1 - dv);
      const w10 = du * (1 - dv);
      const w01 = (1 - du) * dv;
      const w11 = du * dv;

      const texAlpha = w00 * textureData[idx00 + 3] + w10 * textureData[idx10 + 3] + w01 * textureData[idx01 + 3] + w11 * textureData[idx11 + 3];
      if (texAlpha < 5) continue;

      const rawR = w00 * textureData[idx00] + w10 * textureData[idx10] + w01 * textureData[idx01] + w11 * textureData[idx11];
      const rawG = w00 * textureData[idx00 + 1] + w10 * textureData[idx10 + 1] + w01 * textureData[idx01 + 1] + w11 * textureData[idx11 + 1];
      const rawB = w00 * textureData[idx00 + 2] + w10 * textureData[idx10 + 2] + w01 * textureData[idx01 + 2] + w11 * textureData[idx11 + 2];

      outPixels[idx] = Math.round(Math.min(255, Math.max(0, rawR)));
      outPixels[idx + 1] = Math.round(Math.min(255, Math.max(0, rawG)));
      outPixels[idx + 2] = Math.round(Math.min(255, Math.max(0, rawB)));
      outPixels[idx + 3] = 255;
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);

  const maskBuffer = document.createElement('canvas');
  maskBuffer.width = rW;
  maskBuffer.height = rH;
  const mCtx = maskBuffer.getContext('2d');
  mCtx.drawImage(ctx.canvas, 0, 0);

  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskBuffer, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// FIXED: CENTER WALL RENDERER - Proper tile alignment & rotation support
function renderCenterWall(ctx, patternCanvas, minX, minY, quadWidth, quadHeight, rW, rH, repeatsX, repeatsY, originalBottomY = null, layout = 'straight', rotationDeg = 0, tileSizeMm = { width: 600, height: 600 }, groutSize = 0, groutColor = 'transparent') {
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

  let uOffset = 0;
  if (layout === 'row' && rX < 0.99) {
    uOffset = 0.5 - rX / 2;
  }

  let cos = 1, sin = 0;
  let effectiveRotation = rotationDeg || 0;
  if (Math.abs(effectiveRotation) < 0.01 && patternCanvas && patternCanvas.width < patternCanvas.height) {
    effectiveRotation = 90;
  }
  const hasRotation = Math.abs(effectiveRotation) > 0.01;
  if (hasRotation) {
    const rad = (effectiveRotation * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  const overdrawY = wallH * 0.10;
  const wallMinYOver = wallMinY - overdrawY;
  const wallMaxYOver = wallMinY + wallH + overdrawY;
  const wallHOver = wallMaxYOver - wallMinYOver;

  const yStart = 0;
  const yEnd = rH - 1;

  for (let y = yStart; y <= yEnd; y++) {
    for (let x = 0; x < rW; x++) {
      if (originalBottomY && x >= 0 && x < originalBottomY.length) {
        if (y > originalBottomY[x] + 25) continue; // Shift down by 25px to cover skirting gap
      }

      let uRaw = (x - wallMinX) / wallW;
      let vRaw = (y - wallMinYOver) / wallHOver;

      let uGrid = uOffset + uRaw * rX;
      let vGrid = vRaw * rY;

      if (layout === 'brick' || layout === 'stagger') {
        const rowIndex = Math.floor(vGrid);
        if (rowIndex % 2 !== 0) {
          uGrid += 0.5;
        }
      }

      let uLocal = ((uGrid % 1) + 1) % 1;
      let vLocal = ((vGrid % 1) + 1) % 1;

      // ── Grout Joint Separation (Only drawn when groutSize > 0) ────────────
      const useGrout = groutSize > 0 && !!groutColor && groutColor !== 'transparent' && groutColor !== 'none';
      const groutRGB = useGrout ? parseGroutColor(groutColor) : null;
      const groutFracX = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.width || 600)))) : 0;
      const groutFracY = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.height || 600)))) : 0;

      const dst = (y * rW + x) * 4;

      if (useGrout && (vLocal < groutFracY || uLocal < groutFracX)) {
        outPixels[dst] = groutRGB.r;
        outPixels[dst + 1] = groutRGB.g;
        outPixels[dst + 2] = groutRGB.b;
        outPixels[dst + 3] = 255;
        continue;
      }

      if (hasRotation) {
        const uRot = uLocal - 0.5;
        const vRot = vLocal - 0.5;
        uLocal = uRot * cos - vRot * sin + 0.5;
        vLocal = uRot * sin + vRot * cos + 0.5;
      }

      const u = ((uLocal % 1) + 1) % 1;
      const v = ((vLocal % 1) + 1) % 1;

      // Bilinear texture filtering
      const uFull = u * (texW - 1);
      const vFull = v * (texH - 1);
      const u0 = Math.floor(uFull);
      const v0 = Math.floor(vFull);
      const u1 = Math.min(texW - 1, u0 + 1);
      const v1 = Math.min(texH - 1, v0 + 1);
      const du = uFull - u0;
      const dv = vFull - v0;

      const idx00 = (v0 * texW + u0) * 4;
      const idx10 = (v0 * texW + u1) * 4;
      const idx01 = (v1 * texW + u0) * 4;
      const idx11 = (v1 * texW + u1) * 4;

      const w00 = (1 - du) * (1 - dv);
      const w10 = du * (1 - dv);
      const w01 = (1 - du) * dv;
      const w11 = du * dv;

      const texAlpha = w00 * textureData[idx00 + 3] + w10 * textureData[idx10 + 3] + w01 * textureData[idx01 + 3] + w11 * textureData[idx11 + 3];
      if (texAlpha < 5) continue;

      const rawR = w00 * textureData[idx00] + w10 * textureData[idx10] + w01 * textureData[idx01] + w11 * textureData[idx11];
      const rawG = w00 * textureData[idx00 + 1] + w10 * textureData[idx10 + 1] + w01 * textureData[idx01 + 1] + w11 * textureData[idx11 + 1];
      const rawB = w00 * textureData[idx00 + 2] + w10 * textureData[idx10 + 2] + w01 * textureData[idx01 + 2] + w11 * textureData[idx11 + 2];

      outPixels[dst] = Math.round(Math.min(255, Math.max(0, rawR)));
      outPixels[dst + 1] = Math.round(Math.min(255, Math.max(0, rawG)));
      outPixels[dst + 2] = Math.round(Math.min(255, Math.max(0, rawB)));
      outPixels[dst + 3] = 255;
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);

  const maskBuffer = document.createElement('canvas');
  maskBuffer.width = rW;
  maskBuffer.height = rH;
  const mCtx = maskBuffer.getContext('2d');
  mCtx.drawImage(ctx.canvas, 0, 0);

  ctx.save();
  ctx.clearRect(0, 0, rW, rH);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskBuffer, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

function isFullCanvasQuad(quad, width, height) {
  if (!quad || quad.length < 4) return true;
  const px = quadToPixels(quad, width, height);
  if (!px || px.length < 4) return true;
  const margin = 10;
  return (
    px[0].x <= margin && px[0].y <= margin &&
    px[1].x >= width - margin && px[1].y <= margin &&
    px[2].x >= width - margin && px[2].y >= height - margin &&
    px[3].x <= margin && px[3].y >= height - margin
  );
}

function renderFloorProper(ctx, patternCanvas, quad, roomWidth, roomHeight, repeatsX, repeatsY, layout = 'straight', rotationDeg = 0, tileSizeMm = { width: 600, height: 600 }, groutSize = 0, groutColor = 'transparent') {
  if (!ctx || !patternCanvas) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // ── 1. Preserve input surface mask buffer for clipping ───────────────────
  const maskBuffer = document.createElement('canvas');
  maskBuffer.width = w;
  maskBuffer.height = h;
  const mCtx = maskBuffer.getContext('2d');
  mCtx.drawImage(ctx.canvas, 0, 0);

  // ── 2. Read High-Definition Native Texture Data ─────────────────────────
  const texW = patternCanvas.width;
  const texH = patternCanvas.height;
  if (!texW || !texH) return;

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = texW;
  textureCanvas.height = texH;
  const textureCtx = textureCanvas.getContext('2d');
  textureCtx.imageSmoothingEnabled = true;
  try { textureCtx.imageSmoothingQuality = 'high'; } catch (_) { }
  textureCtx.drawImage(patternCanvas, 0, 0, texW, texH);

  let textureData;
  try {
    textureData = textureCtx.getImageData(0, 0, texW, texH).data;
  } catch (err) {
    console.error('renderFloorProper: texture getImageData failed:', err);
    return;
  }

  // ── 3. Determine Floor Quad & Geometry ───────────────────────────────────
  let floorQuad = null;
  const pxQuad = quadToPixels(quad, w, h);
  if (pxQuad && pxQuad.length >= 4 && !isFullCanvasQuad(quad, w, h)) {
    floorQuad = pxQuad;
  }

  let p0, p1, p2, p3;
  if (floorQuad && floorQuad.length >= 4) {
    p0 = floorQuad[0];
    p1 = floorQuad[1];
    p2 = floorQuad[2];
    p3 = floorQuad[3];
  } else {
    p0 = { x: w * 0.20, y: h * 0.45 };
    p1 = { x: w * 0.80, y: h * 0.45 };
    p2 = { x: w * 1.05, y: h - 1 };
    p3 = { x: -w * 0.05, y: h - 1 };
    floorQuad = [p0, p1, p2, p3];
  }

  const topY = Math.min(p0.y, p1.y);
  const bottomY = Math.max(p2.y, p3.y);
  const minY = Math.max(0, Math.floor(topY));
  const maxY = Math.min(h - 1, Math.ceil(bottomY));

  const mapPoint = getQuadToUnitSquareHomography(...floorQuad);

  // ── 4. Output Buffer Setup ───────────────────────────────────────────────
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = w;
  outputCanvas.height = h;
  const outputCtx = outputCanvas.getContext('2d');
  const outputImage = outputCtx.getImageData(0, 0, w, h);
  const outPixels = outputImage.data;

  const rX = repeatsX && repeatsX > 0 ? repeatsX : 1;
  const rY = repeatsY && repeatsY > 0 ? repeatsY : 1;

  // ── 5. Direction & Rotation Setup ────────────────────────────────────────
  let effectiveAngle = rotationDeg || 0;
  if (layout === 'diagonal' && Math.abs(effectiveAngle) < 0.01) {
    effectiveAngle = 45;
  }
  const hasRotation = Math.abs(effectiveAngle) > 0.01;
  let cos = 1, sin = 0;
  if (hasRotation) {
    const rad = (effectiveAngle * Math.PI) / 180;
    cos = Math.cos(rad);
    sin = Math.sin(rad);
  }

  // ── 6. High-Definition Rasterisation Loop ────────────────────────────────
  const useGrout = groutSize > 0 && !!groutColor && groutColor !== 'transparent' && groutColor !== 'none';
  const groutRGB = useGrout ? parseGroutColor(groutColor) : null;
  const groutFracX = useGrout ? Math.min(0.10, Math.max(0.004, (groutSize / (tileSizeMm?.width || 600)))) : 0;
  const groutFracY = useGrout ? Math.min(0.10, Math.max(0.004, (groutSize / (tileSizeMm?.height || 300)))) : 0;

  for (let y = minY; y <= maxY; y++) {
    const rowOffset = y * w;
    const t = Math.max(0, Math.min(1, (y - topY) / Math.max(1, bottomY - topY)));
    const leftX = p0.x + t * (p3.x - p0.x);
    const rightX = p1.x + t * (p2.x - p1.x);
    const widthAtY = Math.max(1, rightX - leftX);

    for (let x = 0; x < w; x++) {
      let uRaw, vRaw;
      if (mapPoint && mapPoint.isValid) {
        const uv = mapPoint(x, y);
        if (uv && !isNaN(uv.u) && !isNaN(uv.v)) {
          uRaw = uv.u;
          vRaw = uv.v;
        } else {
          uRaw = (x - leftX) / widthAtY;
          vRaw = t;
        }
      } else {
        uRaw = (x - leftX) / widthAtY;
        vRaw = t;
      }

      if (hasRotation) {
        const uRot = uRaw - 0.5;
        const vRot = vRaw - 0.5;
        uRaw = uRot * cos - vRot * sin + 0.5;
        vRaw = uRot * sin + vRot * cos + 0.5;
      }

      if (layout === 'brick' || layout === 'stagger') {
        const rowIndex = Math.floor(vRaw * rY);
        if (rowIndex % 2 !== 0) {
          uRaw += 0.5;
        }
      }

      const uGrid = uRaw * rX;
      const vGrid = vRaw * rY;

      // Local tile UV within current tile unit (0..1)
      const uTile = ((uGrid % 1) + 1) % 1;
      const vTile = ((vGrid % 1) + 1) % 1;

      // ── Grout Joint Separation (Only drawn when groutSize > 0) ────────────
      const useGrout = groutSize > 0 && !!groutColor && groutColor !== 'transparent' && groutColor !== 'none';
      const groutRGB = useGrout ? parseGroutColor(groutColor) : null;
      const groutFracX = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.width || 600)))) : 0;
      const groutFracY = useGrout ? Math.min(0.08, Math.max(0.004, (groutSize / (tileSizeMm?.height || 600)))) : 0;

      const idx = (rowOffset + x) * 4;

      if (useGrout && (vTile < groutFracY || uTile < groutFracX)) {
        outPixels[idx] = groutRGB.r;
        outPixels[idx + 1] = groutRGB.g;
        outPixels[idx + 2] = groutRGB.b;
        outPixels[idx + 3] = 255;
        continue;
      }

      const u = uTile;
      const v = vTile;

      // High-Definition bilinear texture filtering matching wall renderer
      const uFull = u * (texW - 1);
      const vFull = v * (texH - 1);
      const u0 = Math.floor(uFull);
      const v0 = Math.floor(vFull);
      const u1 = Math.min(texW - 1, u0 + 1);
      const v1 = Math.min(texH - 1, v0 + 1);
      const du = uFull - u0;
      const dv = vFull - v0;

      const idx00 = (v0 * texW + u0) * 4;
      const idx10 = (v0 * texW + u1) * 4;
      const idx01 = (v1 * texW + u0) * 4;
      const idx11 = (v1 * texW + u1) * 4;

      const w00 = (1 - du) * (1 - dv);
      const w10 = du * (1 - dv);
      const w01 = (1 - du) * dv;
      const w11 = du * dv;

      const texAlpha = w00 * textureData[idx00 + 3] + w10 * textureData[idx10 + 3] +
        w01 * textureData[idx01 + 3] + w11 * textureData[idx11 + 3];
      if (texAlpha < 5) continue;

      const rawR = w00 * textureData[idx00] + w10 * textureData[idx10] + w01 * textureData[idx01] + w11 * textureData[idx11];
      const rawG = w00 * textureData[idx00 + 1] + w10 * textureData[idx10 + 1] + w01 * textureData[idx01 + 1] + w11 * textureData[idx11 + 1];
      const rawB = w00 * textureData[idx00 + 2] + w10 * textureData[idx10 + 2] + w01 * textureData[idx01 + 2] + w11 * textureData[idx11 + 2];

      outPixels[idx] = Math.round(Math.min(255, Math.max(0, rawR)));
      outPixels[idx + 1] = Math.round(Math.min(255, Math.max(0, rawG)));
      outPixels[idx + 2] = Math.round(Math.min(255, Math.max(0, rawB)));
      outPixels[idx + 3] = 255;
    }
  }

  outputCtx.putImageData(outputImage, 0, 0);

  // Apply floor mask using destination-in (matching wall rendering)
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(outputCanvas, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskBuffer, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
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
  originalBottomY = null,
  tileSizeMm = { width: 600, height: 600 },
  groutSize = 0,
  groutColor = 'transparent'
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

  if (orientation === 'left' || orientation === 'right') {
    let centerWallTopYAtCorner = null;
    let centerWallBottomYAtCorner = null;
    if (typeof window !== 'undefined' && window.__surfaceManager) {
      for (const [id, s] of window.__surfaceManager.surfaces.entries()) {
        const lower = id.toLowerCase();
        if (lower.includes('center') || lower.includes('main')) {
          if (s.mask) {
            const cCtx = s.mask.getContext ? s.mask.getContext('2d') : null;
            if (cCtx) {
              const cContour = getWallContour(cCtx);
              if (cContour) {
                centerWallTopYAtCorner = cContour.minY;
                centerWallBottomYAtCorner = cContour.minY + cContour.height;
                break;
              }
            }
          }
        }
      }
    }
    if (orientation === 'left') {
      renderLeftWall(ctx, patternCanvas, pxQuad, roomWidth, roomHeight, repeatsX, repeatsY, rotationDeg, originalBottomY, centerWallTopYAtCorner, centerWallBottomYAtCorner, layout, tileSizeMm, groutSize, groutColor);
    } else {
      renderRightWall(ctx, patternCanvas, pxQuad, roomWidth, roomHeight, repeatsX, repeatsY, rotationDeg, originalBottomY, centerWallTopYAtCorner, centerWallBottomYAtCorner, layout, tileSizeMm, groutSize, groutColor);
    }
  } else {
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

    renderCenterWall(ctx, patternCanvas, useMinX, useMinY, useWidth, useHeight, roomWidth, roomHeight, repeatsX, repeatsY, originalBottomY, layout, rotationDeg, tileSizeMm, groutSize, groutColor);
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
    groutSize = 0,
    groutColor = 'transparent',
    tileSizeMm = { width: 600, height: 600 },
  }
) {
  if (!quad || quad.length < 4) return;
  if (!patternCanvas || !patternCanvas.width || !patternCanvas.height) return;

  if (isFloor) {
    renderFloorProper(ctx, patternCanvas, quad, roomWidth, roomHeight, repeatsX, repeatsY, layout, rotationDeg, tileSizeMm, groutSize, groutColor);
  } else {
    renderWallWithOrientation(ctx, patternCanvas, quad, roomWidth, roomHeight, repeatsX, repeatsY, layout, rotationDeg, surfaceId, originalBottomY, tileSizeMm, groutSize, groutColor);
  }
}