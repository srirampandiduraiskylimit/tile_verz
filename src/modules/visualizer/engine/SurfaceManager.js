/**
 * SurfaceManager — Surface registration, detection, and mask management.
 *
 * Supports three modes:
 *   MODE 1 (PSD Smart Layers)  — Parse named PSD layers into alpha masks.
 *   MODE 2 (Polygon Fallback)  — User-supplied polygon definitions with clipping masks.
 *   MODE 3 (Alpha / Default)   — Auto-detect transparency in room image, or use default quads.
 *
 * Each registered surface:
 *   { id, label, type, mask (HTMLCanvasElement), centroid ({x,y} px), quad ([{x,y}] normalised 0-1) }
 *
 * Pure JS — no React dependency. One instance per room image.
 */

import { extractPsdLayers } from '../../../utils/psdToImage';
import {
  buildMaskFromPoints,
  buildMaskFromImageAlpha,
  imageHasTransparency,
} from '../../../utils/tileUtils';
import { loadMaskCanvas, combineMaskWithPolygon } from '../masks/maskLoader';
import { loadRoomConfig } from '../rooms/roomConfigLoader';

// Default quads (normalised 0..1) used when no PSD / polygon data is available.
const DEFAULT_FLOOR_QUAD = [
  { x: 0.10, y: 0.62 },
  { x: 0.90, y: 0.62 },
  { x: 0.97, y: 0.90 },
  { x: 0.03, y: 0.90 },
];

const DEFAULT_WALL_QUAD = [
  { x: 0.05, y: 0.15 },
  { x: 0.95, y: 0.18 },
  { x: 0.92, y: 0.62 },
  { x: 0.08, y: 0.60 },
];

/**
 * Build a mask canvas from a polygon array of normalised points.
 * Polygon pixels → opaque white; rest → transparent.
 */
function polygonToMask(polygon, width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!polygon || polygon.length < 3) return c;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(polygon[0].x * width, polygon[0].y * height);
  for (let i = 1; i < polygon.length; i++) {
    ctx.lineTo(polygon[i].x * width, polygon[i].y * height);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

/**
 * Compute centroid of opaque pixels in a mask canvas.
 * Samples every `step` pixels for performance on 4K images.
 */
function computeCentroid(maskCanvas, step = 4) {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d');
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (d[(y * w + x) * 4 + 3] > 127) { sx += x; sy += y; n++; }
    }
  }
  return n > 0 ? { x: sx / n, y: sy / n } : { x: w / 2, y: h / 2 };
}

/**
 * Compute centroid from normalised polygon points (0..1).
 * Returns pixel coords for given width/height.
 */
function centroidFromPolygon(polygon, width, height) {
  if (!polygon || polygon.length === 0) return { x: width / 2, y: height / 2 };
  let sx = 0, sy = 0;
  for (const p of polygon) { sx += p.x; sy += p.y; }
  return { x: (sx / polygon.length) * width, y: (sy / polygon.length) * height };
}

export default class SurfaceManager {
  /** @type {Map<string, Object>} id → surface object */
  surfaces = new Map();

  /** Image dimensions */
  width = 0;
  height = 0;

  /** Which mode was used to load surfaces */
  mode = null; // 'psd' | 'polygon' | 'alpha' | 'default'

  // -----------------------------------------------------------------------
  // MODE 0 — Room Config (JSON + masks + polygons)
  // -----------------------------------------------------------------------

  /**
   * Load surfaces from JSON room config.
   * Config shape:
   * {
   *   background: "/rooms/room.png",
   *   surfaces: {
   *     floor: { mask: "/masks/floor_mask.png", polygon: [[x,y], ...] },
   *     mainWall: { mask: "/masks/wall_mask.png", polygon: [...] },
   *     rightWall: { ... },
   *     leftWall: { ... }
   *   }
   * }
   */
  async loadFromRoomConfig(configInput, width, height) {
    this.clear();
    const config = await loadRoomConfig(configInput);
    this.width = width;
    this.height = height;
    this.mode = 'config';

    for (const s of config.surfaces || []) {
      let mask = null;
      if (s.mask) {
        try {
          // eslint-disable-next-line no-await-in-loop
          mask = await loadMaskCanvas(s.mask, width, height);
        } catch (err) {
          console.warn(`SurfaceManager: mask failed to load for "${s.id}" (${s.mask}):`, err?.message || err);
          // Fallback: use default quad so the surface still appears (e.g. Floor option for bedroom-1)
          const defaultQuad = (s.type || s.id || '').toLowerCase().includes('floor')
            ? DEFAULT_FLOOR_QUAD
            : DEFAULT_WALL_QUAD;
          mask = polygonToMask(defaultQuad, width, height);
        }
      }
      if (!mask && s.polygon) {
        mask = polygonToMask(s.polygon, width, height);
      }
      if (!mask) continue;
      if (s.polygon) {
        mask = combineMaskWithPolygon(mask, s.polygon, width, height);
      }
      const centroid = computeCentroid(mask);
      const quad = s.polygon?.length >= 4
        ? s.polygon.slice(0, 4).map((p) => ({
            x: p.x <= 1 ? p.x : p.x / width,
            y: p.y <= 1 ? p.y : p.y / height,
          }))
        : null;

      this.surfaces.set(s.id, {
        id: s.id,
        label: s.label,
        type: s.type,
        mask,
        centroid,
        quad,
        tileCanvas: null,
        tileSizeMm: s.tileSizeMm || { width: 600, height: 600 },
      });
    }
  }

  // -----------------------------------------------------------------------
  // MODE 1 — PSD Smart Layers
  // -----------------------------------------------------------------------

  /**
   * Load surfaces from a PSD file buffer.
   * Extracts named layers (floor, wall, backsplash, ceiling …) as alpha masks.
   * @param {ArrayBuffer} buffer — raw PSD data
   * @returns {{ compositeDataUrl: string, width: number, height: number }}
   */
  async loadFromPsd(buffer) {
    this.clear();
    const result = await extractPsdLayers(buffer);
    if (!result || !result.layers.length) {
      throw new Error('No recognised surface layers found in PSD');
    }

    this.width = result.width;
    this.height = result.height;
    this.mode = 'psd';

    for (const layer of result.layers) {
      if (!layer.centroid) continue; // empty mask — skip
      this.surfaces.set(layer.name, {
        id: layer.name,
        label: layer.label,
        type: layer.type,
        mask: layer.canvas,
        centroid: layer.centroid,
        quad: null, // PSD masks are pixel-precise; no quad needed
        tileCanvas: null,
      });
    }

    return {
      compositeDataUrl: result.compositeDataUrl,
      width: result.width,
      height: result.height,
    };
  }

  // -----------------------------------------------------------------------
  // MODE 2 — Polygon Fallback
  // -----------------------------------------------------------------------

  /**
   * Load surfaces from user-supplied polygon definitions.
   * @param {Array<{ id: string, label?: string, type?: string, polygon: Array<{x:number,y:number}> }>} defs
   * @param {number} width — room image width
   * @param {number} height — room image height
   */
  loadFromPolygons(defs, width, height) {
    this.clear();
    this.width = width;
    this.height = height;
    this.mode = 'polygon';

    for (const def of defs) {
      const id = def.id;
      const label = def.label || id.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const mask = polygonToMask(def.polygon, width, height);
      const centroid = centroidFromPolygon(def.polygon, width, height);
      this.surfaces.set(id, {
        id,
        label,
        type: def.type || id,
        mask,
        centroid,
        quad: def.polygon.length >= 4 ? def.polygon.slice(0, 4) : null,
        tileCanvas: null,
      });
    }
  }

  // -----------------------------------------------------------------------
  // MODE 3 — Alpha Detection / Default Quads
  // -----------------------------------------------------------------------

  /**
   * Auto-detect surfaces from a room image.
   * ALWAYS creates both floor AND wall surfaces.
   * If the image has transparency → floor mask from alpha, wall from default quad.
   * If opaque → both from default quads.
   * @param {HTMLImageElement} img — loaded room image
   */
  loadFromImage(img) {
    this.clear();
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    this.width = w;
    this.height = h;

    let hasAlpha = false;
    try { hasAlpha = imageHasTransparency(img, w, h, 32, 250); } catch (_) { /* ignore */ }

    if (hasAlpha) {
      this.mode = 'alpha';
      // Floor — from image transparency
      const floorMask = buildMaskFromImageAlpha(img, w, h, 250);
      const floorCentroid = computeCentroid(floorMask);
      this.surfaces.set('floor', {
        id: 'floor',
        label: 'Floor',
        type: 'floor',
        mask: floorMask,
        centroid: floorCentroid,
        quad: null,
        tileCanvas: null,
      });
      // Wall — ALWAYS create from default quad (even if image has transparency)
      const wallMask = buildMaskFromPoints(DEFAULT_WALL_QUAD, w, h);
      this.surfaces.set('wall', {
        id: 'wall',
        label: 'Wall',
        type: 'wall',
        mask: wallMask,
        centroid: centroidFromPolygon(DEFAULT_WALL_QUAD, w, h),
        quad: DEFAULT_WALL_QUAD,
        tileCanvas: null,
      });
    } else {
      this.mode = 'default';

      // Floor
      const floorMask = buildMaskFromPoints(DEFAULT_FLOOR_QUAD, w, h);
      this.surfaces.set('floor', {
        id: 'floor',
        label: 'Floor',
        type: 'floor',
        mask: floorMask,
        centroid: centroidFromPolygon(DEFAULT_FLOOR_QUAD, w, h),
        quad: DEFAULT_FLOOR_QUAD,
        tileCanvas: null,
      });

      // Wall
      const wallMask = buildMaskFromPoints(DEFAULT_WALL_QUAD, w, h);
      this.surfaces.set('wall', {
        id: 'wall',
        label: 'Wall',
        type: 'wall',
        mask: wallMask,
        centroid: centroidFromPolygon(DEFAULT_WALL_QUAD, w, h),
        quad: DEFAULT_WALL_QUAD,
        tileCanvas: null,
      });
    }
  }

  // -----------------------------------------------------------------------
  // Accessors
  // -----------------------------------------------------------------------

  /** Get a surface by id. */
  getSurface(id) {
    return this.surfaces.get(id) || null;
  }

  /** Get the mask canvas for a surface. */
  getSurfaceMask(id) {
    return this.surfaces.get(id)?.mask || null;
  }

  /** Get all surfaces as an array (order preserved). */
  getAllSurfaces() {
    return Array.from(this.surfaces.values());
  }

  /** Get surface count. */
  get count() {
    return this.surfaces.size;
  }

  /** Assign a projected tile canvas to a surface (set by TileProjector). */
  setTileCanvas(id, canvas) {
    const s = this.surfaces.get(id);
    if (s) s.tileCanvas = canvas;
  }

  /** Clear a tile from a surface. */
  clearTile(id) {
    const s = this.surfaces.get(id);
    if (s) s.tileCanvas = null;
  }

  /** Clear all surfaces. */
  clear() {
    this.surfaces.clear();
    this.width = 0;
    this.height = 0;
    this.mode = null;
  }

  /** Dispose — call on unmount. */
  dispose() {
    this.clear();
  }
}

export { DEFAULT_FLOOR_QUAD, DEFAULT_WALL_QUAD };
