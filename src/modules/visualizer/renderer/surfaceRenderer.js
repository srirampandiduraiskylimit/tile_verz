import { computeSurfaceRepeats, drawPatternIntoQuad } from './textureMapper';

function ensureCanvas(existing, w, h) {
  if (existing && existing.width === w && existing.height === h) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export default class SurfaceRenderer {
  cache = new Map();

  renderSurface(surface, patternCanvas, roomWidth, roomHeight, options = {}) {
    if (!surface?.mask || !patternCanvas) return null;
    const cacheKey = options.cacheKey || `${surface.id}`;
    const prev = this.cache.get(surface.id);
    if (prev && prev.cacheKey === cacheKey) return prev.canvas;

    const out = ensureCanvas(prev?.canvas, roomWidth, roomHeight);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}
    ctx.clearRect(0, 0, roomWidth, roomHeight);

    // Mask-first flow using source-in as requested:
    // draw white/alpha mask, then paint texture only inside it.
    ctx.drawImage(surface.mask, 0, 0, roomWidth, roomHeight);
    ctx.globalCompositeOperation = 'source-in';

    if (surface.quad?.length >= 4) {
      const repeats = computeSurfaceRepeats({
        quad: surface.quad,
        roomWidth,
        roomHeight,
        patternWidth: patternCanvas.width,
        patternHeight: patternCanvas.height,
        tileSizeMm: options.tileSizeMm,
        rowCount: options.rowCount,
        columnCount: options.columnCount,
        layout: options.layout || 'straight',
        surfaceType: surface.type || surface.id || 'wall',
        patternPhysicalHeightMm: options.patternPhysicalHeightMm,
        patternBandCount: options.patternBandCount,
        wallMaxTileCourses: options.wallMaxTileCourses,
      });
      drawPatternIntoQuad(ctx, {
        patternCanvas,
        quad: surface.quad,
        roomWidth,
        roomHeight,
        repeatsX: repeats.x,
        repeatsY: repeats.y,
        subdivisions: options.subdivisions || 16,
        layout: options.layout || 'straight',
        rotationDeg: options.rotationDeg || 0,
      });
    } else {
      const repeats = computeSurfaceRepeats({
        quad: [
          { x: 0, y: 0 },
          { x: roomWidth, y: 0 },
          { x: roomWidth, y: roomHeight },
          { x: 0, y: roomHeight },
        ],
        roomWidth,
        roomHeight,
        patternWidth: patternCanvas.width,
        patternHeight: patternCanvas.height,
        tileSizeMm: options.tileSizeMm,
        rowCount: options.rowCount,
        columnCount: options.columnCount,
        layout: options.layout || 'straight',
        surfaceType: surface.type || surface.id || 'wall',
        patternPhysicalHeightMm: options.patternPhysicalHeightMm,
        patternBandCount: options.patternBandCount,
        wallMaxTileCourses: options.wallMaxTileCourses,
        aspectRatioCalibrate: true,
      });
      const pw = Math.max(1, patternCanvas.width);
      const ph = Math.max(1, patternCanvas.height);
      const desiredTilePxW = roomWidth / Math.max(1, repeats.x);
      const desiredTilePxH = roomHeight / Math.max(1, repeats.y);
      const scaleX = desiredTilePxW / pw;
      const scaleY = desiredTilePxH / ph;
      const pattern = ctx.createPattern(patternCanvas, 'repeat');
      if (pattern) {
        if (typeof pattern.setTransform === 'function') {
          // Bathroom wall pattern = one canvas for the full calibrated wall (18′×10′). Independent
          // X/Y stretch to the photo aspect ratio breaks real tile proportions (e.g. 300×450 mm).
          if (repeats.x === 1 && repeats.y === 1) {
            const scale = Math.max(scaleX, scaleY);
            const ox = (roomWidth - pw * scale) / 2;
            const oy = (roomHeight - ph * scale) / 2;
            pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, ox, oy]));
          } else {
            pattern.setTransform(new DOMMatrix([scaleX, 0, 0, scaleY, 0, 0]));
          }
        }
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, roomWidth, roomHeight);
      }
    }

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

