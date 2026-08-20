/**
 * ShadowBlender — Lighting preservation pass.
 *
 * Extracts a luminance map from the original room photograph and re-applies
 * it over the tile composite using a two-pass multiply + overlay blend.
 * This is the key technique that makes projected tiles look "photographed"
 * rather than "pasted on."
 *
 * Pipeline:
 *   1. extractLuminance(roomImage) — run once per room load, caches result.
 *   2. applyToComposite(destCtx)   — called every frame after tiles are drawn.
 *
 * Pure JS — no React.
 */

function ensureCanvas(existing, w, h) {
  if (existing && existing.width === w && existing.height === h) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export default class ShadowBlender {
  /** Cached grayscale luminance canvas. */
  luminanceCanvas = null;

  /** Cached masked luminance canvas to avoid GC pressure. */
  _maskedLuminanceCanvas = null;

  /** Width / height of the cached luminance map. */
  width = 0;
  height = 0;

  /** Blend strengths (tuneable per room). */
  multiplyStrength = 0.45;
  overlayStrength = 0.15;

  /**
   * Extract the luminance channel from a room image.
   * Converts to perceptual grayscale: L = 0.299R + 0.587G + 0.114B.
   * Call once per room image load.
   *
   * @param {HTMLImageElement|HTMLCanvasElement} roomImage
   * @param {number} w — target width
   * @param {number} h — target height
   */
  extractLuminance(roomImage, w, h) {
    this.width = w;
    this.height = h;
    this.luminanceCanvas = ensureCanvas(this.luminanceCanvas, w, h);

    const ctx = this.luminanceCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(roomImage, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const d = imageData.data;

    let sum = 0;
    let samples = 0;
    const stepPx = Math.max(1, Math.floor(Math.max(w, h) / 320));
    for (let i = 0; i < d.length; i += 4) {
      const L = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
      d[i] = L;
      d[i + 1] = L;
      d[i + 2] = L;
      d[i + 3] = 255;

      const pxIndex = i / 4;
      const x = pxIndex % w;
      const y = (pxIndex - x) / w;
      if ((x % stepPx === 0) && (y % stepPx === 0)) {
        sum += L;
        samples += 1;
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const avg = samples ? (sum / samples) : 128;
    if (avg < 105) {
      this.multiplyStrength = 0.22;
      this.overlayStrength = 0.20;
    } else if (avg < 140) {
      this.multiplyStrength = 0.28;
      this.overlayStrength = 0.16;
    } else {
      this.multiplyStrength = 0.32;
      this.overlayStrength = 0.12;
    }
  }

  /**
   * Apply the luminance reblend to a destination context that already has
   * room base + tile layers composited.
   *
   * Pass 1 — multiply: re-introduces shadows and darkens tile regions
   * where the original room was dark (under furniture, edges, etc.).
   *
   * Pass 2 — overlay: restores midtone contrast and subtle highlights
   * so tiles don't look flat.
   *
   * @param {CanvasRenderingContext2D} destCtx — context with tiles already drawn
   * @param {number} w — canvas width
   * @param {number} h — canvas height
   * @param {number} [multiplyStr] — override multiply strength (0..1)
   * @param {number} [overlayStr] — override overlay strength (0..1)
   * @param {HTMLCanvasElement|null} [mask] — optional mask to restrict blending to
   */
  applyToComposite(destCtx, w, h, multiplyStr, overlayStr, mask) {
    if (!this.luminanceCanvas) return;

    const ms = typeof multiplyStr === 'number' ? multiplyStr : this.multiplyStrength;
    const os = typeof overlayStr === 'number' ? overlayStr : this.overlayStrength;

    if (ms <= 0 && os <= 0) return;

    let luminanceToDraw = this.luminanceCanvas;

    if (mask) {
      this._maskedLuminanceCanvas = ensureCanvas(this._maskedLuminanceCanvas, w, h);
      const tempCtx = this._maskedLuminanceCanvas.getContext('2d');
      tempCtx.clearRect(0, 0, w, h);

      // 1. Draw the mask
      tempCtx.drawImage(mask, 0, 0, w, h);

      // 2. Blend luminance map in using source-in (only keep luminance where mask is non-transparent)
      tempCtx.globalCompositeOperation = 'source-in';
      tempCtx.drawImage(this.luminanceCanvas, 0, 0, w, h);
      tempCtx.globalCompositeOperation = 'source-over';

      luminanceToDraw = this._maskedLuminanceCanvas;
    }

    // Pass 1: multiply — darkens where room had shadows
    if (ms > 0) {
      destCtx.globalCompositeOperation = 'multiply';
      destCtx.globalAlpha = ms;
      destCtx.drawImage(luminanceToDraw, 0, 0, w, h);
    }

    // Pass 2: overlay — restores contrast/highlights
    if (os > 0) {
      destCtx.globalCompositeOperation = 'overlay';
      destCtx.globalAlpha = os;
      destCtx.drawImage(luminanceToDraw, 0, 0, w, h);
    }

    // Reset
    destCtx.globalCompositeOperation = 'source-over';
    destCtx.globalAlpha = 1;
  }

  /**
   * Whether luminance has been extracted (ready to blend).
   */
  get ready() {
    return !!this.luminanceCanvas;
  }

  /**
   * Dispose cached resources.
   */
  dispose() {
    this.luminanceCanvas = null;
    this._maskedLuminanceCanvas = null;
    this.width = 0;
    this.height = 0;
  }
}
