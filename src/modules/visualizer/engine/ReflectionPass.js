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
  /** Master toggle — enabled by default for glassy/glossy effect. */
  enabled = true;

  /** Reflection opacity (0..1) for polished glass coating finish. */
  opacity = 0.55;

  /** Blur radius in pixels for diffuse depth reflection. */
  blurRadius = 5.0;

  /** Sharp blur radius near contact line (wall base horizon). */
  contactBlurRadius = 1.3;

  /** How far down the glass coating reflection extends (0..1 of surface height). */
  fadeLength = 0.92;

  /** Current finish mode: 'glossy' | 'satin' | 'matt' */
  finishMode = 'glossy';

  /** Cached buffers. */
  _flippedBuffer = null;
  _fadeBuffer = null;
  _reflectionBuffer = null;
  _contactBuffer = null;
  _sheenBuffer = null;

  /**
   * Render the glassy reflection layer for a surface (wall or floor).
   *
   * @param {HTMLCanvasElement} tileLayer — the projected surface tile canvas or room image
   * @param {HTMLCanvasElement} surfaceMask — surface mask canvas
   * @param {number} w — image width
   * @param {number} h — image height
   * @param {boolean} [isFloor=true] — whether target is floor or wall
   * @returns {{ reflection: HTMLCanvasElement|null, sheen: HTMLCanvasElement|null }} — reflection & sheen canvases
   */
  render(tileLayer, surfaceMask, w, h, isFloor = true) {
    if (!this.enabled || !tileLayer || !surfaceMask) {
      return { reflection: null, sheen: null };
    }

    // 1. Prepare vertically flipped base buffer
    this._flippedBuffer = ensureCanvas(this._flippedBuffer, w, h);
    const fCtx = this._flippedBuffer.getContext('2d');
    fCtx.clearRect(0, 0, w, h);

    if (isFloor) {
      fCtx.save();
      fCtx.translate(0, h);
      fCtx.scale(1, -1);
      fCtx.drawImage(tileLayer, 0, 0, w, h);
      fCtx.restore();
    } else {
      fCtx.drawImage(tileLayer, 0, 0, w, h);
    }

    // Find top-most Y (horizon) of floor surface mask
    let floorMinY = 0;
    if (isFloor && surfaceMask) {
      const mCtx = surfaceMask.getContext('2d');
      if (mCtx) {
        try {
          const mData = mCtx.getImageData(0, 0, w, h).data;
          for (let y = 0; y < h; y += 4) {
            for (let x = 0; x < w; x += 8) {
              if (mData[(y * w + x) * 4 + 3] > 20) {
                floorMinY = y;
                break;
              }
            }
            if (floorMinY > 0) break;
          }
        } catch (_) {}
      }
    }

    // 2. Dual-Pass Render: Sharp contact reflection + Soft depth-of-field diffuse pass
    this._reflectionBuffer = ensureCanvas(this._reflectionBuffer, w, h);
    const rCtx = this._reflectionBuffer.getContext('2d');
    rCtx.clearRect(0, 0, w, h);

    const supportsFilter = typeof rCtx.filter !== 'undefined';

    // Pass A: Soft Diffuse Reflection
    if (supportsFilter) {
      rCtx.filter = `brightness(1.15) contrast(1.22) blur(${this.blurRadius}px)`;
    }
    rCtx.drawImage(this._flippedBuffer, 0, 0, w, h);
    if (supportsFilter) {
      rCtx.filter = 'none';
    }

    // Pass B: Crisp Contact Edge Reflection (near horizon)
    if (this.contactBlurRadius > 0 && isFloor) {
      this._contactBuffer = ensureCanvas(this._contactBuffer, w, h);
      const cCtx = this._contactBuffer.getContext('2d');
      cCtx.clearRect(0, 0, w, h);

      if (supportsFilter) {
        cCtx.filter = `brightness(1.18) contrast(1.25) blur(${this.contactBlurRadius}px)`;
      }
      cCtx.drawImage(this._flippedBuffer, 0, 0, w, h);
      if (supportsFilter) {
        cCtx.filter = 'none';
      }

      // Contact mask gradient (sharpest at horizon top, fading in first 35% floor height)
      const contactGradCtx = ensureCanvas(null, w, h).getContext('2d');
      const cGrad = contactGradCtx.createLinearGradient(0, floorMinY, 0, floorMinY + (h - floorMinY) * 0.35);
      cGrad.addColorStop(0.0, 'rgba(255,255,255,0.88)');
      cGrad.addColorStop(0.5, 'rgba(255,255,255,0.44)');
      cGrad.addColorStop(1.0, 'rgba(255,255,255,0.00)');
      contactGradCtx.fillStyle = cGrad;
      contactGradCtx.fillRect(0, 0, w, h);

      cCtx.globalCompositeOperation = 'destination-in';
      cCtx.drawImage(contactGradCtx.canvas, 0, 0, w, h);
      cCtx.globalCompositeOperation = 'source-over';

      // Composite sharp contact edge onto diffuse reflection
      rCtx.drawImage(cCtx.canvas, 0, 0, w, h);
    }

    // 3. Apply Schlick's Fresnel Reflectivity Alpha Curve
    // F(theta) = F0 + (1 - F0) * (1 - cos(theta))^5
    this._fadeBuffer = ensureCanvas(this._fadeBuffer, w, h);
    const gCtx = this._fadeBuffer.getContext('2d');
    gCtx.clearRect(0, 0, w, h);

    const grad = isFloor
      ? gCtx.createLinearGradient(0, floorMinY, 0, h)
      : gCtx.createLinearGradient(0, 0, 0, h * 0.6);

    if (isFloor) {
      grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');  // Horizon grazing angle peak
      grad.addColorStop(0.2, 'rgba(255,255,255,0.58)');  // Fresnel decay curve
      grad.addColorStop(0.5, 'rgba(255,255,255,0.32)');
      grad.addColorStop(0.8, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.05)');  // Perpendicular F0 base
    } else {
      grad.addColorStop(0.0, 'rgba(255,255,255,0.88)');  // Top of wall light grazing
      grad.addColorStop(0.4, 'rgba(255,255,255,0.58)');  // Mid wall specular glaze
      grad.addColorStop(1.0, 'rgba(255,255,255,0.25)');  // Base wall glassiness
    }
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, w, h);

    rCtx.globalCompositeOperation = 'destination-in';
    rCtx.drawImage(this._fadeBuffer, 0, 0, w, h);
    rCtx.globalCompositeOperation = 'source-over';

    // Mask to surface geometry region
    rCtx.globalCompositeOperation = 'destination-in';
    rCtx.drawImage(surfaceMask, 0, 0, w, h);
    rCtx.globalCompositeOperation = 'source-over';

    // 4. Render Specular Clearcoat Sheen Glare Pass (Directional Light Sheen)
    this._sheenBuffer = ensureCanvas(this._sheenBuffer, w, h);
    const sCtx = this._sheenBuffer.getContext('2d');
    sCtx.clearRect(0, 0, w, h);

    // Directional gradient coming from window/light sources starting at floorMinY for floor or top-right for wall
    const sheenGrad = isFloor
      ? sCtx.createLinearGradient(w, floorMinY, 0, h)
      : sCtx.createLinearGradient(w, 0, 0, h);
    if (isFloor) {
      sheenGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.38)');
      sheenGrad.addColorStop(0.3, 'rgba(255, 255, 255, 0.20)');
      sheenGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.06)');
      sheenGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.00)');
    } else {
      sheenGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.65)');
      sheenGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.38)');
      sheenGrad.addColorStop(0.8, 'rgba(255, 255, 255, 0.15)');
      sheenGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.00)');
    }
    sCtx.fillStyle = sheenGrad;
    sCtx.fillRect(0, 0, w, h);

    sCtx.globalCompositeOperation = 'destination-in';
    sCtx.drawImage(surfaceMask, 0, 0, w, h);
    sCtx.globalCompositeOperation = 'source-over';

    return {
      reflection: this._reflectionBuffer,
      sheen: this._sheenBuffer,
    };
  }

  /**
   * Toggle reflection on/off.
   */
  toggle(enabled) {
    this.enabled = typeof enabled === 'boolean' ? enabled : !this.enabled;
  }

  /**
   * Set dynamic finish preset ('glossy' | 'satin' | 'matt').
   */
  setFinishMode(mode = 'glossy') {
    this.finishMode = mode;
    if (mode === 'glossy') {
      this.opacity = 0.65;
      this.blurRadius = 4.5;
      this.contactBlurRadius = 1.2;
      this.fadeLength = 0.92;
    } else if (mode === 'satin') {
      this.opacity = 0.35;
      this.blurRadius = 7.5;
      this.contactBlurRadius = 2.4;
      this.fadeLength = 0.70;
    } else if (mode === 'matt') {
      this.opacity = 0.10;
      this.blurRadius = 14.0;
      this.contactBlurRadius = 5.0;
      this.fadeLength = 0.45;
    }
  }

  /**
   * Update reflection parameters manually.
   */
  setParams({ opacity, blurRadius, contactBlurRadius, fadeLength, finishMode } = {}) {
    if (finishMode) this.setFinishMode(finishMode);
    if (typeof opacity === 'number') this.opacity = Math.max(0, Math.min(1, opacity));
    if (typeof blurRadius === 'number') this.blurRadius = Math.max(0, blurRadius);
    if (typeof contactBlurRadius === 'number') this.contactBlurRadius = Math.max(0, contactBlurRadius);
    if (typeof fadeLength === 'number') this.fadeLength = Math.max(0.1, Math.min(1, fadeLength));
  }

  /**
   * Dispose cached buffers.
   */
  dispose() {
    this._flippedBuffer = null;
    this._fadeBuffer = null;
    this._reflectionBuffer = null;
    this._contactBuffer = null;
    this._sheenBuffer = null;
  }
}
