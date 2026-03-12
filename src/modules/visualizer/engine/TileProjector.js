/**
 * TileProjector — Per-surface perspective tile projection.
 *
 * Projects a repeating tile pattern onto a surface using:
 *   - Subdivided affine triangles (when quad is available) for perspective
 *   - Flat repeat fill + mask clip (when only a mask is available)
 *
 * Caches projected layers per surface so tile switches only re-render the
 * changed surface, not the entire frame.
 *
 * Pure JS — no React.
 */

import SurfaceRenderer from '../renderer/surfaceRenderer';

const MIN_PATTERN_SIZE = 32;
const DEFAULT_SUBDIVISIONS = 16;

/**
 * Ensure a canvas has exact dimensions. Reuse if already correct size.
 */
function ensureCanvas(existing, w, h) {
  if (existing && existing.width === w && existing.height === h) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Scale a source canvas to minimum dimensions if below MIN_PATTERN_SIZE.
 */
function ensureMinSize(source) {
  if (!source) return source;
  if (source.width >= MIN_PATTERN_SIZE && source.height >= MIN_PATTERN_SIZE) return source;
  const w = Math.max(MIN_PATTERN_SIZE, source.width);
  const h = Math.max(MIN_PATTERN_SIZE, source.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(source, 0, 0, w, h);
  return c;
}

/**
 * Bilinear interpolation on a quad (4 corners, normalised 0..1).
 * p0=topLeft, p1=topRight, p2=bottomRight, p3=bottomLeft
 */
export default class TileProjector {
  /** @type {Map<string, { tileLayer: HTMLCanvasElement, patternKey: string }>} */
  cache = new Map();

  /** Number of subdivisions for perspective grid */
  subdivisions = DEFAULT_SUBDIVISIONS;

  /** Pattern repeat count */
  repeats = 8;
  surfaceRenderer = new SurfaceRenderer();

  /**
   * Project a tile pattern onto a surface, returning a masked tile layer canvas.
   *
   * @param {Object} surface — from SurfaceManager: { id, mask, quad }
   * @param {HTMLCanvasElement} patternCanvas — seamless tile pattern (from generateTilePattern)
   * @param {number} roomWidth — room image width in pixels
   * @param {number} roomHeight — room image height in pixels
   * @param {string} [cacheKey] — unique key for cache invalidation (e.g. tile name + settings hash)
   * @param {Object} [options]
   * @returns {HTMLCanvasElement} — tile layer ready for compositing
   */
  projectTile(surface, patternCanvas, roomWidth, roomHeight, cacheKey, options = {}) {
    if (!surface || !patternCanvas || !surface.mask) return null;

    // Check cache
    const fullKey = `${surface.id}:${cacheKey || ''}`;
    const cached = this.cache.get(surface.id);
    if (cached && cached.patternKey === fullKey) return cached.tileLayer;

    const safePattern = ensureMinSize(patternCanvas);
    const w = roomWidth;
    const h = roomHeight;

    const tileLayer = this.surfaceRenderer.renderSurface(surface, safePattern, w, h, {
      cacheKey: fullKey,
      tileSizeMm: options.tileSizeMm,
      layout: options.layout || 'straight',
      rotationDeg: options.rotationDeg || 0,
      subdivisions: options.subdivisions || this.subdivisions,
      rowCount: options.rowCount,
      columnCount: options.columnCount,
    });

    this.cache.set(surface.id, { tileLayer, patternKey: fullKey });
    return tileLayer;
  }

  /**
   * Get a previously projected tile layer from cache.
   */
  getCached(surfaceId) {
    return this.cache.get(surfaceId)?.tileLayer || null;
  }

  /**
   * Invalidate cache for a surface (forces re-projection on next call).
   */
  invalidate(surfaceId) {
    this.cache.delete(surfaceId);
  }

  /**
   * Clear all cached tile layers.
   */
  clearAll() {
    this.cache.clear();
    this.surfaceRenderer.clearAll();
  }

  /**
   * Dispose — free resources.
   */
  dispose() {
    this.clearAll();
  }
}
