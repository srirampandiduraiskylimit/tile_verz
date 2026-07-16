/**
 * RoomCanvasEngine — Orchestrator component for the commercial tile visualiser.
 *
 * Wires together the modular engine pipeline:
 *   SurfaceManager  →  TileProjector  →  ShadowBlender  →  ReflectionPass
 *                            ↓
 *                    RenderCompositor  →  ExportEngine
 *
 * Exposes an imperative API via React ref:
 *   selectSurface(id)       — lock editing to a surface
 *   applyTile(patternCanvas, surfaceId?)  — project tile onto active/specified surface
 *   hoverSurface(id|null)   — highlight surface on indicator hover
 *   toggleReflection(bool?) — toggle floor reflection
 *   exportPNG(scale?)       — 4K lossless export → Promise<Blob>
 *   getDataURL(type?)       — quick data URL export
 *   getSurfaces()           — get all registered surfaces
 *   getSelectedId()         — get currently selected surface id
 *
 * All render state lives in refs — React only re-renders for:
 *   - surfacesReady (triggers indicator overlay in parent)
 *   - containerSize (ResizeObserver)
 */

import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from 'react';

import SurfaceManager from './engine/SurfaceManager';
import TileProjector from './engine/TileProjector';
import ShadowBlender from './engine/ShadowBlender';
import ReflectionPass from './engine/ReflectionPass';
import RenderCompositor from './engine/RenderCompositor';
import ExportEngine from './engine/ExportEngine';
import { loadRoomConfig } from './rooms/roomConfigLoader';

/** Data URL for a placeholder room image when the real asset 404s (e.g. bathroom.png missing). */
function getPlaceholderRoomDataUrl(width = 800, height = 600) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, width, height);
  }
  return canvas.toDataURL('image/png');
}

/**
 * @param {Object} props
 * @param {string} props.roomImageUrl — URL of the room photograph
 * @param {ArrayBuffer|null} [props.psdBuffer] — raw PSD data (Mode 1 surfaces)
 * @param {Object|string|null} [props.roomConfig] — room JSON config with surfaces masks/polygons
 * @param {Array|null} [props.polygonSurfaces] — polygon defs (Mode 2 surfaces)
 * @param {boolean} [props.surfaceOverlayEnabled=true] — enable selected/hover dim overlay
 * @param {Function} [props.onSurfacesReady] — callback(surfaces[]) when surfaces detected
 * @param {Function} [props.onError] — callback(error) on any engine error
 */
const RoomCanvasEngine = forwardRef(function RoomCanvasEngine(
  {
    roomImageUrl,
    psdBuffer = null,
    roomConfig = null,
    polygonSurfaces = null,
    surfaceOverlayEnabled = true,
    onSurfacesReady,
    onError,
  },
  ref,
) {
  // ── DOM refs ──────────────────────────────────────────────────────────
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // ── Engine module refs (instantiated once) ────────────────────────────
  const surfaceMgrRef = useRef(null);
  const tileProjectorRef = useRef(null);
  const shadowBlenderRef = useRef(null);
  const reflectionPassRef = useRef(null);
  const compositorRef = useRef(null);
  const exportEngineRef = useRef(null);

  // ── Internal state refs (no React re-renders) ────────────────────────
  const roomImgRef = useRef(null);
  const selectedIdRef = useRef(null);
  const hoveredIdRef = useRef(null);

  // ── React state (only for UI-triggering changes) ─────────────────────
  const [, setContainerSize] = useState({ w: 0, h: 0 });

  // ── Lazy-initialise engine modules ────────────────────────────────────
  function getModules() {
    if (!surfaceMgrRef.current) surfaceMgrRef.current = new SurfaceManager();
    if (!tileProjectorRef.current) tileProjectorRef.current = new TileProjector();
    if (!shadowBlenderRef.current) shadowBlenderRef.current = new ShadowBlender();
    if (!reflectionPassRef.current) reflectionPassRef.current = new ReflectionPass();
    if (!compositorRef.current) compositorRef.current = new RenderCompositor();
    if (!exportEngineRef.current) exportEngineRef.current = new ExportEngine();
    return {
      sm: surfaceMgrRef.current,
      tp: tileProjectorRef.current,
      sb: shadowBlenderRef.current,
      rp: reflectionPassRef.current,
      rc: compositorRef.current,
      ee: exportEngineRef.current,
    };
  }

  // ── Wire compositor to canvas + modules ───────────────────────────────
  const wireCompositor = useCallback(() => {
    const { sm, tp, sb, rp, rc } = getModules();
    if (!canvasRef.current) return;
    rc.init({
      displayCanvas: canvasRef.current,
      surfaceManager: sm,
      tileProjector: tp,
      shadowBlender: sb,
      reflectionPass: rp,
    });
    rc.surfaceOverlayEnabled = !!surfaceOverlayEnabled;
  }, [surfaceOverlayEnabled]);

  // ── Load room image + detect surfaces ─────────────────────────────────
  useEffect(() => {
    selectedIdRef.current = null;
    hoveredIdRef.current = null;

    const { sm, tp, sb, rc } = getModules();
    sm.clear();
    tp.clearAll();
    sb.dispose();

    if (!roomImageUrl) return;

    const loadImageAndSurfaces = (imgUrl, effectiveRoomConfig = roomConfig) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
      try {
        roomImgRef.current = img;
        const w = img.naturalWidth;
        const h = img.naturalHeight;

        // Detect surfaces
        if (effectiveRoomConfig) {
          sm.loadFromRoomConfig(effectiveRoomConfig, w, h)
            .then(() => {
              finaliseSurfaces(img, w, h);
            })
            .catch((err) => {
              console.warn('Room config mode failed:', err);
              wireCompositor();
              rc.setRoomImage(img, w, h);
              rc.markDirty();
              onSurfacesReady?.([]);
              onError?.(err);
            });
          return;
        }

        if (psdBuffer) {
          // Mode 1: PSD Smart Layers (async)
          sm.loadFromPsd(psdBuffer)
            .then(() => {
              finaliseSurfaces(img, sm.width || w, sm.height || h);
            })
            .catch((err) => {
              // Never fallback to default image masks for PSD mode.
              // This prevents full-canvas accidental texture application.
              console.warn('PSD mode failed:', err);
              wireCompositor();
              rc.setRoomImage(img, w, h);
              rc.markDirty();
              onSurfacesReady?.([]);
              onError?.(err);
            });
          return;
        }

        if (polygonSurfaces && Array.isArray(polygonSurfaces) && polygonSurfaces.length > 0) {
          // Mode 2: Polygon definitions
          sm.loadFromPolygons(polygonSurfaces, w, h);
        } else {
          // Mode 3: Auto-detect from image
          sm.loadFromImage(img);
        }

        finaliseSurfaces(img, w, h);
      } catch (err) {
        console.error('RoomCanvasEngine init error:', err);
        onError?.(err);
      }
      };

      img.onerror = () => {
        // When we have roomConfig (e.g. bathroom) but the background image is missing, use a placeholder so surfaces (floor/wall) are still detected from config
        if (effectiveRoomConfig) {
          const placeholderUrl = getPlaceholderRoomDataUrl(800, 600);
          const fallbackImg = new Image();
          fallbackImg.crossOrigin = 'anonymous';
          fallbackImg.onload = () => {
            roomImgRef.current = fallbackImg;
            const w = fallbackImg.naturalWidth;
            const h = fallbackImg.naturalHeight;
            sm.loadFromRoomConfig(effectiveRoomConfig, w, h)
              .then(() => finaliseSurfaces(fallbackImg, w, h))
              .catch((err) => {
                console.warn('Room config mode failed (placeholder):', err);
                wireCompositor();
                rc.setRoomImage(fallbackImg, w, h);
                rc.markDirty();
                onSurfacesReady?.([]);
                onError?.(err);
              });
          };
          fallbackImg.onerror = () => onError?.(new Error(`Failed to load room image: ${imgUrl}`));
          fallbackImg.src = placeholderUrl;
        } else {
          onError?.(new Error(`Failed to load room image: ${imgUrl}`));
        }
      };

      img.src = imgUrl;
    };

    if (!roomConfig && typeof roomImageUrl === 'string' && /\.json($|\?)/i.test(roomImageUrl)) {
      loadRoomConfig(roomImageUrl)
        .then((cfg) => {
          if (!cfg?.background) throw new Error('Room config missing background');
          loadImageAndSurfaces(cfg.background, cfg);
        })
        .catch((err) => onError?.(err));
      return;
    }

    loadImageAndSurfaces(roomImageUrl, roomConfig);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomImageUrl, psdBuffer, polygonSurfaces, roomConfig]);

  /**
   * After surfaces are detected: extract luminance, wire compositor, render, notify parent.
   */
  const finaliseSurfaces = useCallback((img, w, h) => {
    const { sm, sb, rc } = getModules();

    // Extract luminance for shadow blending
    sb.extractLuminance(img, w, h);

    // Wire compositor and set room image
    wireCompositor();
    rc.setRoomImage(img, w, h);
    rc.markDirty();

    // Notify parent
    const surfaces = sm.getAllSurfaces();
    onSurfacesReady?.(surfaces);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wireCompositor, onSurfacesReady]);

  // ── ResizeObserver for container ──────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setContainerSize({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Cleanup on unmount ────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      compositorRef.current?.dispose();
      surfaceMgrRef.current?.dispose();
      tileProjectorRef.current?.dispose();
      shadowBlenderRef.current?.dispose();
      reflectionPassRef.current?.dispose();
      exportEngineRef.current?.dispose();
    };
  }, []);

  // ── Imperative API ────────────────────────────────────────────────────
  useImperativeHandle(
    ref,
    () => ({
      /**
       * Lock editing to a specific surface.
       * @param {string|null} id — surface id, or null to deselect
       */
      selectSurface(id) {
        selectedIdRef.current = id;
        const rc = compositorRef.current;
        if (rc) {
          rc.selectedSurfaceId = id;
          rc.markDirty();
        }
      },

      /**
       * Highlight a surface on hover (indicator hover effect).
       * @param {string|null} id
       */
      hoverSurface(id) {
        hoveredIdRef.current = id;
        const rc = compositorRef.current;
        if (rc) {
          rc.hoveredSurfaceId = id;
          rc.markDirty();
        }
      },

      /**
       * Project a tile pattern onto a surface.
       * @param {HTMLCanvasElement} patternCanvas — seamless tile pattern
       * @param {string} [surfaceId] — target surface (defaults to selected)
       * @param {string} [cacheKey] — for cache invalidation
       */
      applyTile(patternCanvas, surfaceId, cacheKey, options) {
        const sm = surfaceMgrRef.current;
        const tp = tileProjectorRef.current;
        const rc = compositorRef.current;
        if (!sm || !tp || !rc) return;

        const targetId = surfaceId || selectedIdRef.current;
        if (!targetId) return;

        const surface = sm.getSurface(targetId);
        if (!surface) return;

        const tileLayer = tp.projectTile(surface, patternCanvas, sm.width, sm.height, cacheKey, {
          tileSizeMm: options?.tileSizeMm || surface.tileSizeMm,
          layout: options?.layout || 'straight',
          rotationDeg: options?.rotationDeg || 0,
          subdivisions: options?.subdivisions,
          rowCount: options?.rowCount,
          columnCount: options?.columnCount,
          patternPhysicalHeightMm: options?.patternPhysicalHeightMm,
          patternBandCount: options?.patternBandCount,
          wallMaxTileCourses: options?.wallMaxTileCourses,
          groutSize: options?.groutSize,
          groutColor: options?.groutColor,
        });
        if (tileLayer) {
          sm.setTileCanvas(targetId, tileLayer);
          rc.markDirty(true); // crossfade animation
        }
      },

      /**
       * Remove projected tiles from a surface (e.g. last row undone, or all designs cleared).
       * @param {string} [surfaceId]
       */
      clearSurfaceTiles(surfaceId) {
        const sm = surfaceMgrRef.current;
        const tp = tileProjectorRef.current;
        const rc = compositorRef.current;
        if (!sm || !rc) return;
        const targetId = surfaceId || selectedIdRef.current;
        if (!targetId) return;
        sm.clearTile(targetId);
        tp?.invalidate?.(targetId);
        rc.markDirty(true);
      },

      /**
       * Toggle floor reflection on/off.
       * @param {boolean} [enabled]
       */
      toggleReflection(enabled) {
        const rp = reflectionPassRef.current;
        const rc = compositorRef.current;
        if (!rp || !rc) return;
        rp.toggle(enabled);
        rc.markDirty();
      },

      /**
       * Export current view as PNG Blob.
       * @param {number} [scale=1]
       * @returns {Promise<Blob>}
       */
      exportPNG(scale = 1) {
        const ee = exportEngineRef.current;
        const rc = compositorRef.current;
        if (!ee || !rc) return Promise.reject(new Error('Engine not ready'));
        return ee.exportPNG(rc, scale);
      },

      /**
       * Quick data URL export.
       * @param {string} [type='image/png']
       * @returns {string|null}
       */
      getDataURL(type = 'image/png') {
        const ee = exportEngineRef.current;
        const rc = compositorRef.current;
        if (!ee || !rc) return canvasRef.current?.toDataURL(type) || null;
        return ee.exportDataURL(rc);
      },

      /**
       * Download the export as a file.
       * @param {string} [filename]
       * @param {number} [scale]
       */
      async downloadPNG(filename, scale) {
        const ee = exportEngineRef.current;
        const rc = compositorRef.current;
        if (!ee || !rc) return;
        const waitFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
        for (let i = 0; i < 30; i++) {
          if (rc.roomImage && rc.width > 0 && rc.height > 0) break;
          await waitFrame();
        }
        if (!rc.roomImage || !(rc.width > 0) || !(rc.height > 0)) return;
        let effectiveScale = Number(scale);
        if (!Number.isFinite(effectiveScale) || effectiveScale <= 0) {
          const targetLongSide = 3840;
          const maxPixels = 4096 * 4096;
          const w = Number(rc.width) || 0;
          const h = Number(rc.height) || 0;
          effectiveScale = 1;
          if (w > 0 && h > 0) {
            effectiveScale = Math.max(1, targetLongSide / Math.max(w, h));
            const px = w * h * effectiveScale * effectiveScale;
            if (px > maxPixels) {
              effectiveScale = Math.sqrt(maxPixels / (w * h));
            }
          }
          effectiveScale = Math.max(1, Math.min(8, Math.round(effectiveScale * 100) / 100));
        }
        await ee.downloadPNG(rc, filename, effectiveScale);
      },

      /**
       * Get all registered surfaces.
       * @returns {Array}
       */
      getSurfaces() {
        return surfaceMgrRef.current?.getAllSurfaces() || [];
      },

      /**
       * Get currently selected surface id.
       * @returns {string|null}
       */
      getSelectedId() {
        return selectedIdRef.current;
      },

      /**
       * Check if reflection is enabled.
       * @returns {boolean}
       */
      isReflectionEnabled() {
        return reflectionPassRef.current?.enabled || false;
      },

      /**
       * Get the canvas DOM element (for position calculations).
       * @returns {HTMLCanvasElement|null}
       */
      getCanvasElement() {
        return canvasRef.current;
      },

      /**
       * Get the image native dimensions.
       * @returns {{ width: number, height: number }}
       */
      getImageSize() {
        return {
          width: surfaceMgrRef.current?.width || 0,
          height: surfaceMgrRef.current?.height || 0,
        };
      },

      /**
       * Clear all projected tiles from every surface.
       */
      clearAllTiles() {
        const sm = surfaceMgrRef.current;
        const tp = tileProjectorRef.current;
        const rc = compositorRef.current;
        if (sm) {
          for (const s of sm.getAllSurfaces()) {
            s.tileCanvas = null;
          }
        }
        tp?.clearAll();
        rc?.markDirty();
      },

      /**
       * Force re-render.
       */
      refresh() {
        compositorRef.current?.markDirty();
      },

      /**
       * Full reset: deselect surface, clear all tiles, disable reflection.
       */
      reset() {
        selectedIdRef.current = null;
        hoveredIdRef.current = null;
        const sm = surfaceMgrRef.current;
        const tp = tileProjectorRef.current;
        const rp = reflectionPassRef.current;
        const rc = compositorRef.current;
        if (sm) {
          for (const s of sm.getAllSurfaces()) s.tileCanvas = null;
        }
        tp?.clearAll();
        if (rp) rp.toggle(false);
        if (rc) {
          rc.selectedSurfaceId = null;
          rc.hoveredSurfaceId = null;
          rc.markDirty();
        }
      },
    }),
    [],
  );

  // ── Render ────────────────────────────────────────────────────────────
  if (!roomImageUrl) return null;

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#e5e7eb',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: '100%',
          maxHeight: '100%',
          width: 'auto',
          height: 'auto',
          borderRadius: 0,
          boxShadow: 'none',
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      />
    </div>
  );
});

RoomCanvasEngine.displayName = 'RoomCanvasEngine';

export default RoomCanvasEngine;
