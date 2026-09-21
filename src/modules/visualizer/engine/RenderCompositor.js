/**
 * RenderCompositor — Orchestrates the full render layer stack.
 *
 * Layer order (per frame):
 *   1. Room base image
 *   2. Tile layers (per surface, projected by TileProjector)
 *   3. Shadow / lighting reblend (ShadowBlender luminance pass)
 *   4. Reflection (ReflectionPass, floor only)
 *   5. Selection highlight / dim overlay
 *
 * Uses requestAnimationFrame for smooth rendering.
 * Supports crossfade animation when switching tiles.
 *
 * Pure JS — no React. Instantiated once per RoomCanvasEngine.
 */

import { renderRoomLayers } from '../renderer/roomRenderer';

function ensureCanvas(existing, w, h) {
  if (existing && existing.width === w && existing.height === h) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export default class RenderCompositor {
  /** @type {HTMLCanvasElement} Display canvas (visible to user). */
  displayCanvas = null;
  /** @type {CanvasRenderingContext2D} Display context. */
  displayCtx = null;

  /** @type {HTMLImageElement|HTMLCanvasElement} Room photo. */
  roomImage = null;

  /** Module references — set by RoomCanvasEngine on init. */
  surfaceManager = null;
  tileProjector = null;
  shadowBlender = null;
  reflectionPass = null;

  /** Image dimensions (native resolution). */
  width = 0;
  height = 0;

  /** Currently selected surface id (for highlight). */
  selectedSurfaceId = null;
  /** Currently hovered surface id (for indicator hover). */
  hoveredSurfaceId = null;

  /** Tile layer opacity (1.0 = 100% exact catalog color match across wall & floor). */
  tileLayerOpacity = 1.0;

  /** Dim overlay opacity for non-selected surfaces. */
  dimOpacity = 0;
  /** Enable/disable visual dim highlight overlay. */
  surfaceOverlayEnabled = true;

  // Animation state
  _dirty = true;
  _rafId = null;
  _fadeAlpha = 1;         // Current crossfade alpha (1 = fully new tile)
  _fadePrev = null;       // Previous composite snapshot for crossfade
  _fadeStart = 0;
  _fadeDuration = 200;    // ms
  _running = false;

  // Offscreen buffer for compositing
  _compositeBuffer = null;
  // Reusable buffer for combined tile masks
  _combinedMaskBuffer = null;

  /**
   * Initialise with display canvas and modules.
   */
  init({ displayCanvas, surfaceManager, tileProjector, shadowBlender, reflectionPass }) {
    this.displayCanvas = displayCanvas;
    this.displayCtx = displayCanvas?.getContext('2d') || null;
    this.surfaceManager = surfaceManager;
    this.tileProjector = tileProjector;
    this.shadowBlender = shadowBlender;
    this.reflectionPass = reflectionPass;
  }

  /**
   * Set the room image and dimensions. Resizes display canvas to match.
   */
  setRoomImage(roomImage, w, h) {
    this.roomImage = roomImage;
    this.width = w;
    this.height = h;
    if (this.displayCanvas) {
      this.displayCanvas.width = w;
      this.displayCanvas.height = h;
    }
    this.markDirty();
  }

  /**
   * Mark the compositor as needing a re-render.
   * @param {boolean} [crossfade=false] — animate a crossfade from current frame
   */
  markDirty(crossfade = false) {
    if (crossfade && this.displayCanvas && this.width > 0) {
      // Snapshot current frame for crossfade
      this._fadePrev = ensureCanvas(this._fadePrev, this.width, this.height);
      const ctx = this._fadePrev.getContext('2d');
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.drawImage(this.displayCanvas, 0, 0);
      this._fadeAlpha = 0;
      this._fadeStart = performance.now();
    }

    this._dirty = true;
    this._scheduleFrame();
  }

  /**
   * Schedule a rAF if not already scheduled.
   */
  _scheduleFrame() {
    if (this._rafId) return;
    this._rafId = requestAnimationFrame((ts) => {
      this._rafId = null;
      this._renderFrame(ts);
    });
  }

  /**
   * Core render — draws the full layer stack to the display canvas.
   */
  _renderFrame(timestamp) {
    const ctx = this.displayCtx;
    const rm = this.roomImage;
    if (!ctx || !rm || !this.width || !this.height) {
      this._dirty = false;
      return;
    }

    const w = this.width;
    const h = this.height;

    // Update crossfade alpha
    let isFading = false;
    if (this._fadePrev && this._fadeAlpha < 1) {
      const elapsed = timestamp - this._fadeStart;
      this._fadeAlpha = Math.min(1, elapsed / this._fadeDuration);
      isFading = this._fadeAlpha < 1;
    }

    // Offscreen composite buffer
    this._compositeBuffer = ensureCanvas(this._compositeBuffer, w, h);
    const bCtx = this._compositeBuffer.getContext('2d');
    bCtx.imageSmoothingEnabled = true;
    try { bCtx.imageSmoothingQuality = 'high'; } catch (_) {}
    bCtx.clearRect(0, 0, w, h);

    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}

    // Ensure combined mask buffer is correctly sized
    this._combinedMaskBuffer = ensureCanvas(this._combinedMaskBuffer, w, h);

    renderRoomLayers(bCtx, {
      roomImage: rm,
      width: w,
      height: h,
      surfaces: this.surfaceManager?.getAllSurfaces?.() || [],
      getSurfaceLayer: (id) => this.tileProjector?.getCached(id) || this.surfaceManager?.getSurface(id)?.tileCanvas,
      shadowBlender: this.shadowBlender,
      reflectionPass: this.reflectionPass,
      selectedSurfaceId: this.selectedSurfaceId,
      hoveredSurfaceId: this.hoveredSurfaceId,
      tileOpacity: this.tileLayerOpacity,
      dimOpacity: this.dimOpacity,
      surfaceOverlayEnabled: this.surfaceOverlayEnabled,
      combinedMaskBuffer: this._combinedMaskBuffer,
    });

    // --- Blit to display canvas ---
    ctx.clearRect(0, 0, w, h);

    if (isFading && this._fadePrev) {
      // Crossfade: draw old frame, then new frame at partial alpha
      ctx.drawImage(this._fadePrev, 0, 0, w, h);
      ctx.globalAlpha = this._fadeAlpha;
      ctx.drawImage(this._compositeBuffer, 0, 0, w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(this._compositeBuffer, 0, 0, w, h);
      this._fadePrev = null;
    }

    this._dirty = false;

    // Continue animation loop if fading
    if (isFading) {
      this._scheduleFrame();
    }
  }

  /**
   * Draw selection highlight: dim everything then punch out the selected surface.
   */
  _drawSelectionHighlight(ctx, w, h) {
    const selectedMask = this.surfaceManager.getSurfaceMask(this.selectedSurfaceId);
    if (!selectedMask) return;

    // Create dim overlay with punch-out
    const overlay = ensureCanvas(null, w, h);
    const oCtx = overlay.getContext('2d');
    oCtx.clearRect(0, 0, w, h);

    // Fill with semi-transparent dark
    oCtx.fillStyle = `rgba(0, 0, 0, ${this.dimOpacity})`;
    oCtx.fillRect(0, 0, w, h);

    // Punch out the selected surface
    oCtx.globalCompositeOperation = 'destination-out';
    oCtx.drawImage(selectedMask, 0, 0, w, h);
    oCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(overlay, 0, 0, w, h);
  }

  /**
   * Draw hover highlight: subtle dimming of non-hovered surfaces.
   */
  _drawHoverHighlight(ctx, w, h) {
    const hoveredMask = this.surfaceManager.getSurfaceMask(this.hoveredSurfaceId);
    if (!hoveredMask) return;

    const overlay = ensureCanvas(null, w, h);
    const oCtx = overlay.getContext('2d');
    oCtx.clearRect(0, 0, w, h);

    // Light dim
    oCtx.fillStyle = 'rgba(0, 0, 0, 0)';
    oCtx.fillRect(0, 0, w, h);

    // Punch out hovered
    oCtx.globalCompositeOperation = 'destination-out';
    oCtx.drawImage(hoveredMask, 0, 0, w, h);
    oCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(overlay, 0, 0, w, h);
  }

  /**
   * Render to an arbitrary context (used by ExportEngine for offscreen export).
   * This is a synchronous, non-animated single-frame render.
   */
  renderToContext(destCtx, w, h) {
    const rm = this.roomImage;
    if (!destCtx || !rm) return;
    destCtx.imageSmoothingEnabled = true;
    try { destCtx.imageSmoothingQuality = 'high'; } catch (_) {}

    this._combinedMaskBuffer = ensureCanvas(this._combinedMaskBuffer, w, h);

    renderRoomLayers(destCtx, {
      roomImage: rm,
      width: w,
      height: h,
      surfaces: this.surfaceManager?.getAllSurfaces?.() || [],
      getSurfaceLayer: (id) => this.tileProjector?.getCached(id) || this.surfaceManager?.getSurface(id)?.tileCanvas,
      shadowBlender: this.shadowBlender,
      reflectionPass: this.reflectionPass,
      selectedSurfaceId: null,
      hoveredSurfaceId: null,
      tileOpacity: this.tileLayerOpacity,
      dimOpacity: this.dimOpacity,
      surfaceOverlayEnabled: false,
      combinedMaskBuffer: this._combinedMaskBuffer,
    });
  }

  /**
   * Stop rAF loop and release resources.
   */
  dispose() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._compositeBuffer = null;
    this._combinedMaskBuffer = null;
    this._fadePrev = null;
    this.displayCanvas = null;
    this.displayCtx = null;
    this.roomImage = null;
  }
}
