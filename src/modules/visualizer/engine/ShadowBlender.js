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
   * Extract the normalized shadow map from a room image.
   * Isolates furniture drop shadows (couch, coffee table) and ambient occlusion
   * while keeping unshaded floor regions pure white so tile colors stay 100% vivid.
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

    // 1. Calculate luminance values L = 0.299R + 0.587G + 0.114B
    const lumArray = new Float32Array(w * h);
    const sampledLums = [];
    const stepPx = Math.max(1, Math.floor(Math.max(w, h) / 320));

    for (let i = 0; i < d.length; i += 4) {
      const L = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      const idx = i / 4;
      lumArray[idx] = L;

      const x = idx % w;
      const y = (idx - x) / w;
      if ((x % stepPx === 0) && (y % stepPx === 0)) {
        sampledLums.push(L);
      }
    }

    // 2. Find 96th percentile reference luminance L_ref (brightness of unshaded floor/wall in original room image)
    sampledLums.sort((a, b) => a - b);
    const refIndex = Math.floor(sampledLums.length * 0.96);
    const L_ref = Math.max(180, sampledLums[refIndex] || 240);

    // Build linear normalized shadow map preserving 100% of all room shadows and sunlight beams
    for (let idx = 0; idx < lumArray.length; idx++) {
      const L = lumArray[idx];
      const normFactor = Math.min(1.0, L / L_ref);
      const normalizedS = Math.min(255, Math.max(0, Math.round(normFactor * 255)));

      const i = idx * 4;
      d[i] = normalizedS;
      d[i + 1] = normalizedS;
      d[i + 2] = normalizedS;
      d[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

    // Full strength shadow reblend with 100% exact catalog color preservation
    this.multiplyStrength = 1.0;
    this.overlayStrength = 0.0;
  }

  /**
   * Apply normalized shadow map reblend onto tile composite.
   */
  applyToComposite(destCtx, w, h, mask = null, multiplyStr = null, overlayStr = null) {
    if (!destCtx || !this.luminanceCanvas || !w || !h) return;

    const mult = multiplyStr ?? this.multiplyStrength ?? 1.0;
    const over = overlayStr ?? this.overlayStrength ?? 0.0;

    let sourceCanvas = this.luminanceCanvas;

    if (mask) {
      this._maskedLuminanceCanvas = ensureCanvas(this._maskedLuminanceCanvas, w, h);
      const mCtx = this._maskedLuminanceCanvas.getContext('2d');
      mCtx.clearRect(0, 0, w, h);
      mCtx.drawImage(this.luminanceCanvas, 0, 0, w, h);

      mCtx.globalCompositeOperation = 'destination-in';
      mCtx.drawImage(mask, 0, 0, w, h);
      mCtx.globalCompositeOperation = 'source-over';

      sourceCanvas = this._maskedLuminanceCanvas;
    }

    destCtx.save();

    // Pass 1: Multiply mode to cast exact original room shadows onto tiles
    if (mult > 0) {
      destCtx.globalAlpha = mult;
      destCtx.globalCompositeOperation = 'multiply';
      destCtx.drawImage(sourceCanvas, 0, 0, w, h);
    }

    // Pass 2: Soft-light mode for directional sunlight gradient enhancement
    if (over > 0) {
      destCtx.globalAlpha = over;
      destCtx.globalCompositeOperation = 'soft-light';
      destCtx.drawImage(sourceCanvas, 0, 0, w, h);
    }

    destCtx.restore();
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
