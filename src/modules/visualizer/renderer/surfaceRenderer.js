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
      const pattern = ctx.createPattern(patternCanvas, 'repeat');
      if (pattern) ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, roomWidth, roomHeight);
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

