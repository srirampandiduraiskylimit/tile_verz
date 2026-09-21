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

/**
 * Helper to convert data URL to a Blob safely if canvas.toBlob fails or is unavailable.
 */
function dataURLToBlob(dataURL) {
  try {
    const parts = dataURL.split(';base64,');
    const contentType = parts[0].split(':')[1];
    const raw = window.atob(parts[1]);
    const uInt8Array = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; ++i) {
      uInt8Array[i] = raw.charCodeAt(i);
    }
    return new Blob([uInt8Array], { type: contentType });
  } catch (e) {
    console.warn('dataURLToBlob conversion failed:', e);
    return null;
  }
}

export default class ExportEngine {
  /**
   * Export the current visualiser state in High Definition with flexible options.
   *
   * @param {import('./RenderCompositor').default} compositor — the render compositor instance
   * @param {Object} [options]
   * @param {'4k'|'2k'|'1080p'|'native'|number} [options.resolution='4k'] — preset or explicit long side px
   * @param {number} [options.scale] — optional explicit scale factor
   * @param {string} [options.format='image/png'] — 'image/png' | 'image/jpeg' | 'image/webp'
   * @param {number} [options.quality=0.95] — quality for jpeg/webp (0.8 to 1.0)
   * @param {Object} [options.watermark] — optional watermark / tile spec badge
   * @param {Function} [options.onProgress] — progress status callback (message, pct)
   * @returns {Promise<{ blob: Blob, dataUrl: string, width: number, height: number, format: string, scale: number }>}
   */
  exportHD(compositor, options = {}) {
    return new Promise((resolve, reject) => {
      try {
        if (!compositor || !compositor.roomImage) {
          reject(new Error('Visualizer engine not ready or room image not loaded'));
          return;
        }

        const baseW = Number(compositor.width) || 0;
        const baseH = Number(compositor.height) || 0;
        if (baseW <= 0 || baseH <= 0) {
          reject(new Error('Invalid visualizer dimensions'));
          return;
        }

        options.onProgress?.('Calculating optimal HD dimensions...', 15);

        // 1. Calculate target resolution scale
        let scale = 1;
        const maxSide = Math.max(baseW, baseH);
        const preset = typeof options.resolution === 'string' ? options.resolution.toLowerCase() : null;

        if (Number.isFinite(options.scale) && options.scale > 0) {
          scale = Number(options.scale);
        } else if (preset === '4k') {
          scale = Math.max(1, 3840 / maxSide);
        } else if (preset === '2k') {
          scale = Math.max(1, 2560 / maxSide);
        } else if (preset === '1080p') {
          scale = Math.max(1, 1920 / maxSide);
        } else if (preset === 'native') {
          scale = 1;
        } else if (Number.isFinite(options.resolution) && options.resolution > 0) {
          scale = Math.max(0.5, options.resolution / maxSide);
        } else {
          // Default: 4K long side (capped safely)
          scale = Math.max(1, 3840 / maxSide);
        }

        // Cap maximum total pixels to 4096 * 4096 (16.7 MP) to prevent browser GPU/memory limits
        const maxPixels = 4096 * 4096;
        let exportW = Math.round(baseW * scale);
        let exportH = Math.round(baseH * scale);
        if (exportW * exportH > maxPixels) {
          scale = Math.sqrt(maxPixels / (baseW * baseH));
          exportW = Math.round(baseW * scale);
          exportH = Math.round(baseH * scale);
        }

        // Round scale to 3 decimals
        scale = Math.round(scale * 1000) / 1000;

        options.onProgress?.(`Rendering scene at ${exportW} × ${exportH} px...`, 40);

        // 2. Prepare high-resolution offscreen canvas
        const offscreen = document.createElement('canvas');
        offscreen.width = exportW;
        offscreen.height = exportH;
        const ctx = offscreen.getContext('2d', { alpha: true });
        if (!ctx) {
          reject(new Error('Could not create offscreen canvas 2D context'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}

        // Scale context so compositor renders with sub-pixel sharpness
        if (scale !== 1) {
          ctx.scale(scale, scale);
        }

        // 3. Render full photorealistic layer stack
        compositor.renderToContext(ctx, baseW, baseH);

        // 4. Default watermark: ONLY "TILEVERZ VISUALIZER"
        const wm = options.watermark !== undefined ? options.watermark : { enabled: true };
        if (wm && wm.enabled !== false) {
          options.onProgress?.('Applying watermark...', 70);
          ctx.setTransform(1, 0, 0, 1, 0, 0); // reset to native pixel space
          this._renderWatermarkBadge(ctx, exportW, exportH, wm);
        }

        options.onProgress?.('Encoding 4K HD image file...', 85);

        const format = options.format || 'image/png';
        const quality = typeof options.quality === 'number' ? Math.max(0.1, Math.min(1.0, options.quality)) : 0.95;

        // 5. Convert to Blob with DataURL fallback
        const finishExport = (blob, dataUrl = null) => {
          options.onProgress?.('Export completed successfully', 100);
          resolve({
            blob,
            dataUrl: dataUrl || (blob ? URL.createObjectURL(blob) : null),
            width: exportW,
            height: exportH,
            format,
            scale,
          });
        };

        try {
          offscreen.toBlob(
            (blob) => {
              if (blob) {
                finishExport(blob);
              } else {
                // Fallback to dataURL conversion
                try {
                  const dataUrl = offscreen.toDataURL(format, quality);
                  const fallbackBlob = dataURLToBlob(dataUrl);
                  finishExport(fallbackBlob, dataUrl);
                } catch (dataErr) {
                  reject(dataErr);
                }
              }
            },
            format,
            quality,
          );
        } catch (blobErr) {
          // If toBlob threw (e.g. security restriction), try dataURL
          try {
            const dataUrl = offscreen.toDataURL(format, quality);
            const fallbackBlob = dataURLToBlob(dataUrl);
            finishExport(fallbackBlob, dataUrl);
          } catch (dataErr) {
            reject(new Error(`Failed to export canvas image: ${blobErr.message || dataErr.message}`));
          }
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Render a sleek, subtle watermark for "TILEVERZ VISUALIZER" at the bottom right.
   *
   * @private
   */
  _renderWatermarkBadge(ctx, width, height, watermark = {}) {
    const scaleFactor = Math.max(0.8, Math.min(2.5, width / 1920));
    const paddingX = Math.round(18 * scaleFactor);
    const paddingY = Math.round(10 * scaleFactor);
    const boxMargin = Math.round(28 * scaleFactor);
    const borderRadius = Math.round(10 * scaleFactor);
    const fontSize = Math.round(14 * scaleFactor);

    const brandText = (watermark.text || watermark.brand || 'TILEVERZ VISUALIZER').toUpperCase();

    ctx.save();
    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

    const textMetrics = ctx.measureText(brandText);
    const textWidth = textMetrics.width;
    const dotSize = Math.round(4 * scaleFactor);
    const dotGap = Math.round(10 * scaleFactor);

    const boxWidth = textWidth + paddingX * 2 + dotSize * 2 + dotGap;
    const boxHeight = fontSize + paddingY * 2;
    const boxX = width - boxWidth - boxMargin;
    const boxY = height - boxHeight - boxMargin;

    // Glass pill background
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxWidth, boxHeight, borderRadius);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = Math.round(12 * scaleFactor);
    ctx.shadowOffsetY = Math.round(4 * scaleFactor);
    ctx.fill();

    // Subtle border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = Math.max(1, Math.round(1.2 * scaleFactor));
    ctx.stroke();

    ctx.shadowColor = 'transparent';

    // Accent orange indicator dot
    const dotX = boxX + paddingX + dotSize;
    const dotY = boxY + boxHeight / 2;
    ctx.beginPath();
    ctx.arc(dotX, dotY, dotSize, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();

    // Brand text - crisp white
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(brandText, dotX + dotSize + dotGap, dotY);

    ctx.restore();
  }

  /**
   * High Definition Download: renders in 4K HD and automatically initiates browser download.
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {Object} [options]
   * @returns {Promise<{ success: boolean, width: number, height: number, filename: string }>}
   */
  async downloadHD(compositor, options = {}) {
    const opts = {
      resolution: '4k',
      format: 'image/png',
      watermark: { enabled: true, brand: 'TILEVERZ VISUALIZER' },
      ...options,
    };
    const result = await this.exportHD(compositor, opts);
    const ext = (opts.format || 'image/png').includes('jpeg') || (opts.format || '').includes('jpg')
      ? 'jpg'
      : (opts.format || '').includes('webp')
      ? 'webp'
      : 'png';

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const cleanRoom = (opts.roomName || 'room').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = opts.filename || `TileVerz_${cleanRoom}_4K_${timestamp}.${ext}`;

    let objectUrl = null;
    let downloadHref = null;

    if (result.blob) {
      objectUrl = URL.createObjectURL(result.blob);
      downloadHref = objectUrl;
    } else if (result.dataUrl) {
      downloadHref = result.dataUrl;
    } else {
      throw new Error('Export generated neither Blob nor DataURL');
    }

    const a = document.createElement('a');
    a.href = downloadHref;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    if (objectUrl) {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    }

    return {
      success: true,
      width: result.width,
      height: result.height,
      filename,
    };
  }

  /**
   * Export the current visualiser state as a PNG Blob (Legacy / Standard API).
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {number} [scale=1]
   * @returns {Promise<Blob>}
   */
  async exportPNG(compositor, scale = 1) {
    const res = await this.exportHD(compositor, { scale, format: 'image/png' });
    return res.blob;
  }

  /**
   * Export as a data URL (Legacy / Standard API).
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {number} [scale=1]
   * @returns {string|null}
   */
  exportDataURL(compositor, scale = 1) {
    try {
      const w = Math.round((compositor?.width || 0) * scale);
      const h = Math.round((compositor?.height || 0) * scale);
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
   * Trigger a browser download of the export (Legacy / Standard API).
   *
   * @param {import('./RenderCompositor').default} compositor
   * @param {string} [filename='room-design.png']
   * @param {number} [scale=1]
   */
  async downloadPNG(compositor, filename = 'room-design.png', scale = 1) {
    return this.downloadHD(compositor, {
      scale,
      filename,
      format: 'image/png',
    });
  }

  dispose() {
    // Nothing to clean up — stateless.
  }
}
