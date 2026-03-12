/**
 * ReflectionPass — Optional glossy floor reflection effect.
 *
 * When enabled, produces a reflection canvas by:
 *   1. Cloning the floor tile layer
 *   2. Flipping it vertically
 *   3. Applying a Gaussian blur (GPU-accelerated via ctx.filter)
 *   4. Applying a gradient-fade alpha (strong at top, fading to transparent)
 *   5. Masking to the floor region
 *
 * The result is composited at low opacity (10-25%) to simulate glossy
 * floor reflection seen on commercial tile visualisers.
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

export default class ReflectionPass {
  /** Master toggle. */
  enabled = false;

  /** Reflection opacity (0..1). Typical: 0.10 – 0.25. */
  opacity = 0.18;

  /** Blur radius in pixels. */
  blurRadius = 6;

  /** How far down the reflection extends (0..1 of surface height). */
  fadeLength = 0.6;

  /** Cached buffers. */
  _flippedBuffer = null;
  _fadeBuffer = null;
  _reflectionBuffer = null;

  /**
   * Render the reflection layer for a floor surface.
   *
   * @param {HTMLCanvasElement} tileLayer — the projected floor tile canvas
   * @param {HTMLCanvasElement} surfaceMask — floor mask canvas
   * @param {number} w — image width
   * @param {number} h — image height
   * @returns {HTMLCanvasElement|null} — reflection canvas ready for compositing, or null
   */
  render(tileLayer, surfaceMask, w, h) {
    if (!this.enabled || !tileLayer || !surfaceMask) return null;

    // 1. Flip vertically
    this._flippedBuffer = ensureCanvas(this._flippedBuffer, w, h);
    const fCtx = this._flippedBuffer.getContext('2d');
    fCtx.clearRect(0, 0, w, h);
    fCtx.save();
    fCtx.translate(0, h);
    fCtx.scale(1, -1);
    fCtx.drawImage(tileLayer, 0, 0, w, h);
    fCtx.restore();

    // 2. Apply blur (GPU-accelerated in modern browsers)
    this._reflectionBuffer = ensureCanvas(this._reflectionBuffer, w, h);
    const rCtx = this._reflectionBuffer.getContext('2d');
    rCtx.clearRect(0, 0, w, h);

    // Use CSS filter blur if supported, otherwise draw as-is (acceptable fallback)
    const supportsFilter = typeof rCtx.filter !== 'undefined';
    if (supportsFilter && this.blurRadius > 0) {
      rCtx.filter = `blur(${this.blurRadius}px)`;
    }
    rCtx.drawImage(this._flippedBuffer, 0, 0, w, h);
    if (supportsFilter) {
      rCtx.filter = 'none';
    }

    // 3. Apply gradient fade (top = visible, bottom = transparent)
    this._fadeBuffer = ensureCanvas(this._fadeBuffer, w, h);
    const gCtx = this._fadeBuffer.getContext('2d');
    gCtx.clearRect(0, 0, w, h);

    // Create a vertical gradient for the alpha mask
    const grad = gCtx.createLinearGradient(0, 0, 0, h * this.fadeLength);
    grad.addColorStop(0, 'rgba(255,255,255,0.3)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.15)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, w, h);

    // Apply gradient fade via destination-in on the reflection
    rCtx.globalCompositeOperation = 'destination-in';
    rCtx.drawImage(this._fadeBuffer, 0, 0, w, h);
    rCtx.globalCompositeOperation = 'source-over';

    // 4. Mask to surface region
    rCtx.globalCompositeOperation = 'destination-in';
    rCtx.drawImage(surfaceMask, 0, 0, w, h);
    rCtx.globalCompositeOperation = 'source-over';

    return this._reflectionBuffer;
  }

  /**
   * Toggle reflection on/off.
   */
  toggle(enabled) {
    this.enabled = typeof enabled === 'boolean' ? enabled : !this.enabled;
  }

  /**
   * Update reflection parameters.
   */
  setParams({ opacity, blurRadius, fadeLength } = {}) {
    if (typeof opacity === 'number') this.opacity = Math.max(0, Math.min(1, opacity));
    if (typeof blurRadius === 'number') this.blurRadius = Math.max(0, blurRadius);
    if (typeof fadeLength === 'number') this.fadeLength = Math.max(0.1, Math.min(1, fadeLength));
  }

  /**
   * Dispose cached buffers.
   */
  dispose() {
    this._flippedBuffer = null;
    this._fadeBuffer = null;
    this._reflectionBuffer = null;
  }
}
