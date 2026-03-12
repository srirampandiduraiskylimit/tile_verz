/**
 * PSD → image for Room Canvas.
 * - From File (dynamic upload): psdFileToDataUrl(file)
 * - From URL (default folder /psd/*.psd): psdUrlToDataUrl(url)
 * - Layer extraction: extractPsdLayers / extractPsdLayersFromFile
 */

async function readPsdFromBuffer(buffer) {
  const { readPsd } = await import('ag-psd');
  return readPsd(buffer, { skipCompositeImageData: false });
}

function canvasToDataUrl(canvas) {
  if (!canvas || typeof canvas.toDataURL !== 'function') return null;
  return canvas.toDataURL('image/png');
}

/** Convert a PSD file (from input) to PNG data URL. */
export async function psdFileToDataUrl(file) {
  if (!file || !file.name.toLowerCase().endsWith('.psd')) return null;
  try {
    const buffer = await file.arrayBuffer();
    const psd = await readPsdFromBuffer(buffer);
    return canvasToDataUrl(psd.canvas);
  } catch (e) {
    console.warn('PSD parse failed:', e);
    return null;
  }
}

/** Fetch a PSD from URL (e.g. /psd/room.psd) and convert to PNG data URL. */
export async function psdUrlToDataUrl(url) {
  if (!url || !url.toLowerCase().endsWith('.psd')) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const psd = await readPsdFromBuffer(buffer);
    return canvasToDataUrl(psd.canvas);
  } catch (e) {
    console.warn('PSD fetch/parse failed:', e);
    return null;
  }
}

export function isPsdFile(file) {
  return file && file.name && file.name.toLowerCase().endsWith('.psd');
}

// ---------------------------------------------------------------------------
// PSD Smart Layer Extraction (MODE 1 for SurfaceManager)
// ---------------------------------------------------------------------------

/** Known surface type keywords matched against PSD layer names. */
const SURFACE_KEYWORDS = ['floor', 'wall', 'backsplash', 'ceiling', 'counter', 'tabletop'];

/**
 * Classify a PSD layer name into a surface type.
 * Returns { type, label } or null if the layer is not a recognised surface.
 */
function classifyLayerName(raw) {
  const name = (raw || '').toLowerCase().trim();
  for (const kw of SURFACE_KEYWORDS) {
    if (name.includes(kw)) {
      // Derive a human-readable label: "wall-left" -> "Wall Left"
      const label = name
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return { type: kw, label };
    }
  }
  return null;
}

/**
 * Build an alpha mask canvas from a layer canvas.
 * Non-transparent pixels (alpha >= threshold) → opaque white = tileable.
 * Transparent pixels → alpha 0 = ignore.
 * The mask is rendered at the full PSD dimensions so it aligns with the composite.
 */
function layerToMask(layerCanvas, bounds, psdWidth, psdHeight, alphaThreshold = 10) {
  const mask = document.createElement('canvas');
  mask.width = psdWidth;
  mask.height = psdHeight;
  const ctx = mask.getContext('2d');

  // Draw layer at its offset position
  const lx = bounds?.left ?? 0;
  const ly = bounds?.top ?? 0;
  ctx.drawImage(layerCanvas, lx, ly);

  // Convert to binary mask
  const id = ctx.getImageData(0, 0, psdWidth, psdHeight);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    const keep = a >= alphaThreshold;
    d[i] = keep ? 255 : 0;
    d[i + 1] = keep ? 255 : 0;
    d[i + 2] = keep ? 255 : 0;
    d[i + 3] = keep ? 255 : 0;
  }
  ctx.putImageData(id, 0, 0);
  return mask;
}

/**
 * Compute the centroid (center of mass) of opaque pixels in a mask canvas.
 * Returns { x, y } in pixel coordinates, or null if mask is empty.
 */
function computeMaskCentroid(maskCanvas) {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d');
  const id = ctx.getImageData(0, 0, w, h);
  const d = id.data;
  let sumX = 0, sumY = 0, count = 0;
  // Sample every 4th pixel for speed on large images
  const step = 4;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] > 127) {
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }
  if (count === 0) return null;
  return { x: sumX / count, y: sumY / count };
}

/**
 * Extract named surface layers from a PSD ArrayBuffer.
 *
 * Returns:
 * {
 *   layers: [{ name, type, label, canvas (mask), centroid, bounds }],
 *   composite: HTMLCanvasElement (flattened PSD),
 *   compositeDataUrl: string,
 *   width: number,
 *   height: number,
 * }
 */
export async function extractPsdLayers(buffer) {
  const psd = await readPsdFromBuffer(buffer);
  const layers = [];

  function walk(children) {
    for (const child of children || []) {
      // Recurse into groups
      if (child.children) {
        walk(child.children);
        continue;
      }
      if (!child.canvas || !child.name) continue;

      const info = classifyLayerName(child.name);
      if (!info) continue;

      const bounds = {
        left: child.left ?? 0,
        top: child.top ?? 0,
        right: child.right ?? child.canvas.width,
        bottom: child.bottom ?? child.canvas.height,
      };

      const mask = layerToMask(child.canvas, bounds, psd.width, psd.height);
      const centroid = computeMaskCentroid(mask);

      layers.push({
        name: child.name.toLowerCase().trim(),
        type: info.type,
        label: info.label,
        canvas: mask,
        centroid,
        bounds,
        opacity: child.opacity ?? 1,
      });
    }
  }

  walk(psd.children);

  return {
    layers,
    composite: psd.canvas,
    compositeDataUrl: canvasToDataUrl(psd.canvas),
    width: psd.width,
    height: psd.height,
  };
}

/**
 * Extract PSD layers from a File object (convenience wrapper).
 */
export async function extractPsdLayersFromFile(file) {
  if (!isPsdFile(file)) return null;
  try {
    const buffer = await file.arrayBuffer();
    return extractPsdLayers(buffer);
  } catch (e) {
    console.warn('PSD layer extraction failed:', e);
    return null;
  }
}

/**
 * Extract PSD layers from a URL (convenience wrapper).
 */
export async function extractPsdLayersFromUrl(url) {
  if (!url || !url.toLowerCase().endsWith('.psd')) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    return extractPsdLayers(buffer);
  } catch (e) {
    console.warn('PSD layer extraction from URL failed:', e);
    return null;
  }
}
