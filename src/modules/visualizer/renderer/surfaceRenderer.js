// SurfaceRenderer.js - WITH FLOOR PERSPECTIVE QUAD AUTO-DETECTION

import { computeSurfaceRepeats, drawPatternIntoQuad } from './textureMapper.js';

const DEFAULT_FLOOR_QUAD = [
  { x: 0.36, y: 0.55 },
  { x: 0.64, y: 0.55 },
  { x: 0.995, y: 1.0 },
  { x: 0.005, y: 1.0 },
];

function isFullCanvasQuad(quad, width, height) {
  if (!quad || quad.length < 4) return true;
  const p0 = quad[0], p1 = quad[1], p2 = quad[2], p3 = quad[3];
  const isNorm = p0.x === 0 && p0.y === 0 && p1.x === 1 && p1.y === 0 && p2.x === 1 && p2.y === 1 && p3.x === 0 && p3.y === 1;
  const isPx = p0.x === 0 && p0.y === 0 && Math.abs(p1.x - width) < 2 && p1.y === 0 && Math.abs(p2.x - width) < 2 && Math.abs(p2.y - height) < 2 && p3.x === 0 && Math.abs(p3.y - height) < 2;
  return isNorm || isPx;
}

function ensureCanvas(existing, w, h) {
  if (existing && existing.width === w && existing.height === h) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function isSourceReady(src) {
  if (!src) return false;
  if (src instanceof HTMLCanvasElement) return src.width > 0 && src.height > 0;
  if (src instanceof HTMLImageElement) return src.complete && src.naturalWidth > 0 && src.naturalHeight > 0;
  if (typeof src.width === 'number' && typeof src.height === 'number') return src.width > 0 && src.height > 0;
  return false;
}

function toSafeCanvas(source) {
  if (!isSourceReady(source)) return null;
  if (source instanceof HTMLCanvasElement) return source;

  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  try {
    ctx.drawImage(source, 0, 0, w, h);
  } catch (err) {
    console.error('SurfaceRenderer: failed to copy texture:', err);
    return null;
  }
  return canvas;
}

function composeStackedCanvas(bands, wallWidthPx, wallHeightPx) {
  const readySources = bands.map((band) => toSafeCanvas(band.image));

  const totalRows = bands.reduce((sum, b) => sum + Math.max(0, Number(b.rows) || 0), 0);
  if (totalRows <= 0) {
    console.warn('composeStackedCanvas: total rows/weight is 0');
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(wallWidthPx);
  canvas.height = Math.ceil(wallHeightPx);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let yCursorFromBottom = 0;
  let anyBandDrawn = false;

  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    const source = readySources[i];
    const shareRows = Math.max(0, Number(band.rows) || 0);
    const bandHeightPx = (shareRows / totalRows) * canvas.height;

    if (bandHeightPx <= 0) continue;

    const bandTopY = canvas.height - yCursorFromBottom - bandHeightPx;

    if (!source) {
      console.warn(`composeStackedCanvas: band "${band.id}" texture not ready`);
      yCursorFromBottom += bandHeightPx;
      continue;
    }

    const srcW = source.width;
    const srcH = source.height;
    const tileDrawH = Math.min(bandHeightPx, canvas.height);
    const tileDrawW = tileDrawH * (srcW / srcH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bandTopY, canvas.width, bandHeightPx);
    ctx.clip();

    for (let x = 0; x < canvas.width; x += tileDrawW) {
      for (let y = bandTopY; y < bandTopY + bandHeightPx; y += tileDrawH) {
        ctx.drawImage(source, x, y, tileDrawW, tileDrawH);
      }
    }
    ctx.restore();

    anyBandDrawn = true;
    yCursorFromBottom += bandHeightPx;
  }

  return anyBandDrawn ? canvas : null;
}

function hasAnyOpaquePixels(canvas, sampleStep = 8) {
  try {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y += sampleStep) {
      for (let x = 0; x < width; x += sampleStep) {
        const idx = (y * width + x) * 4;
        if (data[idx + 3] > 0) return true;
      }
    }
    return false;
  } catch (err) {
    return true;
  }
}

/**
 * Detect the actual floor perspective corners from a mask canvas (already
 * drawn to ctx).  Returns normalised [0..1] quad points or null.
 *
 * This is used to pass a real quad to computeSurfaceRepeats so the repeat
 * count is computed from the ACTUAL room geometry instead of the generic
 * DEFAULT_FLOOR_QUAD, ensuring tile counts look natural.
 */
function detectFloorQuadFromMaskCtx(ctx, w, h) {
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h).data;
  } catch (_) {
    return null;
  }

  let topY = null, bottomY = null;

  topScan: for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (imgData[(y * w + x) * 4 + 3] > 10) { topY = y; break topScan; }
    }
  }
  bottomScan: for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      if (imgData[(y * w + x) * 4 + 3] > 10) { bottomY = y; break bottomScan; }
    }
  }

  if (topY === null || bottomY === null || bottomY - topY < 20) return null;

  const targetBottomY = Math.max(bottomY, h - 1);
  const cx = w * 0.5;
  const topWidth = w * 0.32;
  const bottomWidth = w * 0.99;

  const topMinX = Math.max(0, cx - topWidth / 2);
  const topMaxX = Math.min(w, cx + topWidth / 2);
  const bottomMinX = Math.max(0, cx - bottomWidth / 2);
  const bottomMaxX = Math.min(w, cx + bottomWidth / 2);

  // Return normalised quad [0..1]
  return [
    { x: topMinX / w, y: topY / h },
    { x: topMaxX / w, y: topY / h },
    { x: bottomMaxX / w, y: targetBottomY / h },
    { x: bottomMinX / w, y: targetBottomY / h },
  ];
}

export default class SurfaceRenderer {
  cache = new Map();
  pendingLoads = new WeakSet();

  _watchForReady(img, onFixed, label) {
    if (!(img instanceof HTMLImageElement)) return;
    if (this.pendingLoads.has(img)) return;
    if (isSourceReady(img)) return;

    this.pendingLoads.add(img);
    const onLoad = () => {
      this.pendingLoads.delete(img);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      onFixed();
    };
    const onError = () => {
      this.pendingLoads.delete(img);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      console.error(`SurfaceRenderer: ${label} failed to load:`, img.src);
    };
    img.addEventListener('load', onLoad, { once: true });
    img.addEventListener('error', onError, { once: true });
  }

  renderSurface(surface, patternSource, roomWidth, roomHeight, options = {}, onReady) {
    if (!surface?.mask) return null;

    if (!isSourceReady(surface.mask)) {
      console.warn('SurfaceRenderer: surface.mask is not loaded yet');
      this._watchForReady(surface.mask, () => {
        this.invalidate(surface.id);
        const canvas = this.renderSurface(surface, patternSource, roomWidth, roomHeight, options, onReady);
        if (canvas && typeof onReady === 'function') onReady(canvas);
      }, 'surface.mask');
      return this.cache.get(surface.id)?.canvas || null;
    }

    const usingBands = Array.isArray(options.bands) && options.bands.length > 0;
    if (!usingBands && !patternSource) {
      console.warn('renderSurface: No pattern source available');
      return null;
    }

    const cacheKey = usingBands
      ? `${surface.id}:bands:${options.bands.map((b) => `${b.id}:${b.rows}`).join('|')}`
      : (options.cacheKey || `${surface.id}:${options.tileId || options.productId || 'default'}`);

    const prev = this.cache.get(surface.id);
    if (prev && prev.cacheKey === cacheKey && prev.canvas) {
      return prev.canvas;
    }

    let patternCanvas = null;

    if (usingBands) {
      patternCanvas = composeStackedCanvas(options.bands, roomWidth, roomHeight);

      if (!patternCanvas) {
        options.bands.forEach((band) => {
          this._watchForReady(band.image, () => {
            this.invalidate(surface.id);
            const canvas = this.renderSurface(surface, patternSource, roomWidth, roomHeight, options, onReady);
            if (canvas && typeof onReady === 'function') onReady(canvas);
          }, `band "${band.id}" texture`);
        });
        return prev?.canvas || null;
      }
    } else {
      patternCanvas = toSafeCanvas(patternSource);

      if (!patternCanvas) {
        this._watchForReady(patternSource, () => {
          this.invalidate(surface.id);
          const canvas = this.renderSurface(surface, patternSource, roomWidth, roomHeight, options, onReady);
          if (canvas && typeof onReady === 'function') onReady(canvas);
        }, 'tile texture');
        return prev?.canvas || null;
      }
    }

    const out = ensureCanvas(prev?.canvas, roomWidth, roomHeight);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (_) { }

    // ── Draw mask to ctx so we can read it for corner detection ─────────────
    ctx.clearRect(0, 0, roomWidth, roomHeight);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(surface.mask, 0, 0, roomWidth, roomHeight);

    // ── Determine surface type ───────────────────────────────────────────────
    let isFloor = false;
    const surfaceType = (surface.type || '').toLowerCase();
    const surfaceId = (surface.id || '').toLowerCase();

    if (surfaceType === 'floor' || surfaceType === 'f' ||
      surfaceId === 'floor' || surfaceId === 'f' ||
      surfaceId.includes('floor')) {
      isFloor = true;
    }

    // ── Determine the render quad ────────────────────────────────────────────
    //
    // For floors:
    //   • If the surface has an explicit polygon quad, use it.
    //   • Otherwise auto-detect corners from the freshly drawn mask so that
    //     computeSurfaceRepeats (and the renderer itself) work from the real
    //     room geometry rather than the generic DEFAULT_FLOOR_QUAD.
    //
    // For walls:
    //   • Keep existing behaviour (use surface.quad or a full-canvas fallback).
    let renderQuad = surface.quad;

    if (isFloor) {
      if (!renderQuad || renderQuad.length < 4 || isFullCanvasQuad(renderQuad, roomWidth, roomHeight)) {
        // Try to detect the real floor corners from the mask we just drew
        const detectedQuad = detectFloorQuadFromMaskCtx(ctx, roomWidth, roomHeight);
        renderQuad = detectedQuad || DEFAULT_FLOOR_QUAD;
      }
    } else {
      // For walls, use full canvas quad so texture mapping covers top ceiling to bottom floor
      renderQuad = [
        { x: 0, y: 0 },
        { x: roomWidth, y: 0 },
        { x: roomWidth, y: roomHeight },
        { x: 0, y: roomHeight },
      ];
    }

    ctx.globalCompositeOperation = 'source-over';

    const layout = usingBands ? 'straight' : (options.layout || 'straight');

    const repeats = usingBands
      ? { x: 1, y: 1 }
      : computeSurfaceRepeats({
        quad: renderQuad,
        roomWidth,
        roomHeight,
        patternWidth: patternCanvas.width,
        patternHeight: patternCanvas.height,
        tileSizeMm: options.tileSizeMm,
        rowCount: options.rowCount,
        columnCount: options.columnCount,
        layout,

        // IMPORTANT: pass the actual surface type
        surfaceType: surface.type,

        patternPhysicalHeightMm: options.patternPhysicalHeightMm,
        patternBandCount: options.patternBandCount,
        wallMaxTileCourses: options.wallMaxTileCourses,
        surfaceId: surface.id,
        ctx,
        originalBottomY: surface.originalBottomY,
        category: options.category,
      });

    // Ensure repeats are valid
    const finalRepeatsX = Math.max(0.1, repeats.x);
    const finalRepeatsY = Math.max(0.1, repeats.y);

    // Draw pattern – pass surface.id so left/right walls are identified correctly.
    // renderPerspectiveWall reads mask alpha from ctx and writes texels only on
    // opaque mask pixels, so no source-atop compositing is needed.
    drawPatternIntoQuad(ctx, {
      patternCanvas,
      quad: renderQuad,
      roomWidth,
      roomHeight,
      repeatsX: finalRepeatsX,
      repeatsY: finalRepeatsY,
      subdivisions: options.subdivisions || (isFloor ? 64 : 16),
      layout,
      rotationDeg: options.rotationDeg || 0,
      isFloor,
      surfaceId: surface.id,
      originalBottomY: surface.originalBottomY,
      groutSize: options.groutSize ?? 0,
      groutColor: options.groutColor || 'transparent',
      tileSizeMm: options.tileSizeMm,
    });

    ctx.globalCompositeOperation = 'source-over';

    this.cache.set(surface.id, { cacheKey, canvas: out });
    return out;
  }

  getCached(surfaceId) {
    return this.cache.get(surfaceId)?.canvas || null;
  }

  invalidate(surfaceId) {
    this.cache.delete(surfaceId);
  }

  clearAll() {
    this.cache.clear();
  }
}