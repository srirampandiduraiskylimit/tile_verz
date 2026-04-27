/**
 * ExportEngine — Lossless PNG export at any scale (up to 4K+).
 *
 * Uses an offscreen canvas rendered by RenderCompositor.renderToContext()
 * so the export captures exactly what the user sees (minus selection UI).
 *
 * Returns a Blob (for download / cloud upload) or a data URL.
 *
 * Pure JS — no React.
 */

export default class ExportEngine {
  /**
   * Export the current visualiser state as a PNG Blob.
   *
   * @param {import('./RenderCompositor').default} compositor — the render compositor instance
   * @param {number} [scale=1] — multiplier on native resolution (2 = 2x, useful for 4K)
   * @returns {Promise<Blob>}
   */
  exportPNG(compositor, scale = 1) {
    return new Promise((resolve, reject) => {
      try {
        const w = Math.round(compositor.width * scale);
        const h = Math.round(compositor.height * scale);
        if (w <= 0 || h <= 0) {
          reject(new Error('Invalid export dimensions'));
          return;
        }

        const offscreen = document.createElement('canvas');
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}
        }

        // Scale context so compositor renders at higher resolution
        if (scale !== 1) {
          ctx.scale(scale, scale);
        }

        compositor.renderToContext(ctx, compositor.width, compositor.height);

        offscreen.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Canvas toBlob returned null'));
          },
          'image/png',
        );
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Export as a data URL (for quick preview or cloud upload).
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {number} [scale=1]
   * @returns {string|null} data URL string
   */
  exportDataURL(compositor, scale = 1) {
    try {
      const w = Math.round(compositor.width * scale);
      const h = Math.round(compositor.height * scale);
      if (w <= 0 || h <= 0) return null;

      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}
      }

      if (scale !== 1) {
        ctx.scale(scale, scale);
      }

      compositor.renderToContext(ctx, compositor.width, compositor.height);
      return offscreen.toDataURL('image/png');
    } catch (err) {
      console.warn('Export data URL failed:', err);
      return null;
    }
  }

  /**
   * Trigger a browser download of the export.
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {string} [filename='room-design.png']
   * @param {number} [scale=1]
   */
  async downloadPNG(compositor, filename = 'room-design.png', scale = 1) {
    const blob = await this.exportPNG(compositor, scale);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  dispose() {
    // Nothing to clean up — stateless.
  }
}
