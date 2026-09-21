/**
 * Production tile render engine — mask-based pipeline only.
 * No React; pure rendering. Designed for easy WebGL migration later.
 *
 * Pipeline order (mandatory):
 * 1. Build tile pattern (repeat, optionally scaled by tile size mm).
 * 2. Draw pattern to offscreen, apply floor mask (destination-in).
 * 3. Composite: room base → masked tiles on top → multiply for lighting.
 *
 * Supports: high-res (4K+), buffer reuse, optional pattern scale.
 * Future-ready: options shape allows grout, rotation, layout, shadow without API change.
 */

// Default scale: 600mm tile ≈ 150px at typical view (configurable)
const DEFAULT_PX_PER_MM = 0.25;
// Minimum pattern size so createPattern doesn't produce a dense dot grid
const MIN_PATTERN_SIZE = 32;

/**
 * Ensure a canvas has exact dimensions; create or resize. Reuse to reduce GC.
 */
function ensureCanvas(canvas, width, height) {
    if (!canvas || canvas.width !== width || canvas.height !== height) {
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        return c;
    }
    return canvas;
}

/**
 * Get a canvas from an image (draw once). Used for mask when we have an HTMLImageElement.
 */
function imageToCanvas(img, targetWidth, targetHeight) {
    const w = targetWidth ?? img.naturalWidth ?? img.width;
    const h = targetHeight ?? img.naturalHeight ?? img.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return c;
}

/**
 * Build a repeating pattern canvas from a tile texture, scaled by tile size (mm → px).
 * Pattern is seamless repeat; scale drives how large one tile appears (px per mm).
 * Structure allows future: grout, rotation, layout (brick/herringbone) by drawing into this canvas.
 */
function buildPatternCanvas(tileSource, tileSizeMm, pixelsPerMm) {
    const tw = (tileSizeMm?.width ?? 600) * (pixelsPerMm ?? DEFAULT_PX_PER_MM);
    const th = (tileSizeMm?.height ?? 600) * (pixelsPerMm ?? DEFAULT_PX_PER_MM);
    const pw = Math.max(1, Math.round(tw));
    const ph = Math.max(1, Math.round(th));
    const canvas = document.createElement('canvas');
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    // Future: grout, rotation, layout could be applied here
    ctx.drawImage(tileSource, 0, 0, pw, ph);
    return canvas;
}

/**
 * Normalize mask to a canvas with correct alpha for destination-in:
 * floor = opaque white (keep), non-floor = transparent (discard).
 * For images: derive alpha from luminance so black=discard, white=keep.
 */
function getMaskCanvas(maskSource, width, height) {
    if (!maskSource) return null;
    let canvas;
    if (maskSource instanceof HTMLCanvasElement) {
        canvas = maskSource.width === width && maskSource.height === height
            ? maskSource
            : scaleCanvas(maskSource, width, height);
    } else {
        canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(maskSource, 0, 0, width, height);
        const id = ctx.getImageData(0, 0, width, height);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
            const L = (d[i] + d[i + 1] + d[i + 2]) / 3;
            d[i + 3] = L > 127 ? 255 : 0;
        }
        ctx.putImageData(id, 0, 0);
    }
    return canvas;
}

function scaleCanvas(source, width, height) {
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, source.width, source.height, 0, 0, width, height);
    return out;
}

/**
 * Ensure pattern canvas is at least MIN_PATTERN_SIZE in each dimension to avoid a dense dot grid when repeated.
 */
function ensureMinPatternSize(source) {
    if (!source || source.width >= MIN_PATTERN_SIZE && source.height >= MIN_PATTERN_SIZE) return source;
    const w = Math.max(MIN_PATTERN_SIZE, source.width);
    const h = Math.max(MIN_PATTERN_SIZE, source.height);
    return scaleCanvas(source, w, h);
}

/**
 * Draw the pattern buffer into the tile layer using the floor quad so tiles follow room perspective.
 * Quad points in normalized coords (0..1): [topLeft, topRight, bottomRight, bottomLeft].
 */
function drawPatternPerspective(tileCtx, patternBuffer, pointsNorm, width, height) {
    if (!pointsNorm || pointsNorm.length < 4) return;
    const p0 = { x: pointsNorm[0].x * width, y: pointsNorm[0].y * height };
    const p1 = { x: pointsNorm[1].x * width, y: pointsNorm[1].y * height };
    const p2 = { x: pointsNorm[2].x * width, y: pointsNorm[2].y * height };
    const p3 = { x: pointsNorm[3].x * width, y: pointsNorm[3].y * height };

    // Triangle 1: p0, p1, p2. Affine maps (0,0)->p0, (1,0)->p1, (0,1)->p2.
    tileCtx.save();
    tileCtx.beginPath();
    tileCtx.moveTo(p0.x, p0.y);
    tileCtx.lineTo(p1.x, p1.y);
    tileCtx.lineTo(p2.x, p2.y);
    tileCtx.closePath();
    tileCtx.clip();
    tileCtx.setTransform(p1.x - p0.x, p1.y - p0.y, p2.x - p0.x, p2.y - p0.y, p0.x, p0.y);
    tileCtx.drawImage(patternBuffer, 0, 0, width, height, 0, 0, 1, 1);
    tileCtx.restore();

    // Triangle 2: p0, p2, p3
    tileCtx.save();
    tileCtx.beginPath();
    tileCtx.moveTo(p0.x, p0.y);
    tileCtx.lineTo(p2.x, p2.y);
    tileCtx.lineTo(p3.x, p3.y);
    tileCtx.closePath();
    tileCtx.clip();
    tileCtx.setTransform(p2.x - p0.x, p2.y - p0.y, p3.x - p0.x, p3.y - p0.y, p0.x, p0.y);
    tileCtx.drawImage(patternBuffer, 0, 0, width, height, 0, 0, 1, 1);
    tileCtx.restore();
}

/**
 * Build a floor mask from normalized quad points (0..1). Used so tiles are strictly inside the floor quad — no random shapes.
 */
function buildQuadMask(points, width, height) {
    if (!points || points.length < 4) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(points[0].x * width, points[0].y * height);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x * width, points[i].y * height);
    ctx.closePath();
    ctx.fill();
    return canvas;
}

/**
 * Run the full mask pipeline. All drawing is done offscreen; final result is blitted once to destCtx (no flicker).
 * When floorPoints (normalized 0..1) are provided, tiles are drawn with perspective and clipped to that quad only
 * — no random shapes; texture/vector is applied only to the floor area (reference: other-site behavior).
 *
 * @param {CanvasRenderingContext2D} destCtx - Target context (display canvas)
 * @param {Object} options
 * @param {HTMLImageElement|HTMLCanvasElement} options.roomImage - Room/reference image
 * @param {HTMLImageElement|HTMLCanvasElement|null} options.maskImage - Floor mask (used only when no floorPoints)
 * @param {HTMLImageElement|HTMLCanvasElement|null} options.tileTexture - Seamless tile texture
 * @param {{ x: number, y: number }[]} [options.floorPoints] - Floor quad (0..1); when set, mask is this quad only
 * @param {{ width: number, height: number }} [options.tileSizeMm] - Tile size in mm for pattern scale
 * @param {number} [options.pixelsPerMm] - Scale factor mm → px for pattern
 * @param {boolean} [options.multiplyBlend=true] - Apply multiply so tiles pick up room lighting
 * @param {number} [options.multiplyStrength=0.5] - 0..1; lower = more room light shows through (more realistic)
 * @param {number} [options.tileLayerOpacity=0.98] - Opacity of tile layer so it blends with room
 * @param {HTMLCanvasElement} [options.bufferTileLayer] - Reusable buffer for masked tile layer
 * @param {HTMLCanvasElement} [options.bufferPattern] - Reusable buffer for full-size pattern fill
 * @param {HTMLCanvasElement} [options.bufferFinal] - Reusable buffer for final composite
 * @param {HTMLCanvasElement|HTMLImageElement|null} [options.wallTexture] - Tile texture for wall (independent from floor)
 * @param {{ x: number, y: number }[]} [options.wallPoints] - Wall quad (0..1) for perspective; required if wallTexture set
 * @param {HTMLCanvasElement} [options.bufferWallLayer] - Reusable buffer for wall tile layer
 * @param {HTMLCanvasElement} [options.bufferWallPattern] - Reusable buffer for wall pattern fill
 */
export function renderMaskPipeline(destCtx, options) {
    const {
        roomImage,
        maskImage,
        tileTexture,
        floorPoints,
        tileSizeMm,
        pixelsPerMm,
        multiplyBlend = true,
        multiplyStrength = 0.5,
        tileLayerOpacity = 1.0,
        bufferTileLayer,
        bufferPattern,
        bufferFinal,
        wallTexture,
        wallPoints,
        bufferWallLayer,
        bufferWallPattern,
    } = options || {};

    if (!destCtx || !roomImage) return { bufferTileLayer, bufferFinal, bufferPattern, bufferWallLayer, bufferWallPattern };

    const width = roomImage.naturalWidth ?? roomImage.width;
    const height = roomImage.naturalHeight ?? roomImage.height;
    if (!width || !height) return { bufferTileLayer, bufferFinal, bufferPattern, bufferWallLayer, bufferWallPattern };

    // Floor mask: quad or image-based
    const maskCanvas = (floorPoints && floorPoints.length >= 4)
        ? buildQuadMask(floorPoints, width, height)
        : getMaskCanvas(maskImage, width, height);

    let tileLayer = null;
    let patternBuffer = null;
    let patternCanvas = tileTexture instanceof HTMLCanvasElement
        ? (tileTexture.width > 0 && tileTexture.height > 0 ? tileTexture : null)
        : (tileTexture && (tileTexture.naturalWidth ?? tileTexture.width) && (tileTexture.naturalHeight ?? tileTexture.height)
            ? buildPatternCanvas(tileTexture, tileSizeMm, pixelsPerMm)
            : null);
    patternCanvas = patternCanvas ? ensureMinPatternSize(patternCanvas) : null;

    if (patternCanvas && maskCanvas) {
        tileLayer = ensureCanvas(bufferTileLayer, width, height);
        const tctx = tileLayer.getContext('2d');
        tctx.clearRect(0, 0, width, height);
        patternBuffer = ensureCanvas(bufferPattern, width, height);
        const pctx = patternBuffer.getContext('2d');
        const pat = pctx.createPattern(patternCanvas, 'repeat');
        if (pat) {
            pctx.fillStyle = pat;
            pctx.fillRect(0, 0, width, height);
        }
        if (floorPoints && floorPoints.length >= 4) {
            drawPatternPerspective(tctx, patternBuffer, floorPoints, width, height);
        } else {
            tctx.drawImage(patternBuffer, 0, 0, width, height);
        }
        tctx.globalCompositeOperation = 'destination-in';
        tctx.drawImage(maskCanvas, 0, 0, width, height);
        tctx.globalCompositeOperation = 'source-over';
    }

    // Wall layer (independent from floor — change wall or floor alone)
    let wallLayer = null;
    let wallPatternBuffer = null;
    if (wallTexture && wallPoints && wallPoints.length >= 4) {
        const wallMaskCanvas = buildQuadMask(wallPoints, width, height);
        const wallPatternCanvas = wallTexture instanceof HTMLCanvasElement
            ? (wallTexture.width > 0 && wallTexture.height > 0 ? wallTexture : null)
            : (wallTexture.naturalWidth && wallTexture.naturalHeight
                ? buildPatternCanvas(wallTexture, tileSizeMm, pixelsPerMm)
                : null);
        const wallPattern = wallPatternCanvas ? ensureMinPatternSize(wallPatternCanvas) : null;
        if (wallPattern && wallMaskCanvas) {
            wallLayer = ensureCanvas(bufferWallLayer, width, height);
            const wctx = wallLayer.getContext('2d');
            wctx.clearRect(0, 0, width, height);
            wallPatternBuffer = ensureCanvas(bufferWallPattern, width, height);
            const wpctx = wallPatternBuffer.getContext('2d');
            const wpat = wpctx.createPattern(wallPattern, 'repeat');
            if (wpat) {
                wpctx.fillStyle = wpat;
                wpctx.fillRect(0, 0, width, height);
            }
            drawPatternPerspective(wctx, wallPatternBuffer, wallPoints, width, height);
            wctx.globalCompositeOperation = 'destination-in';
            wctx.drawImage(wallMaskCanvas, 0, 0, width, height);
            wctx.globalCompositeOperation = 'source-over';
        }
    }

    // Final composite: room → floor tiles → wall tiles → multiply for shadows/lighting
    const final = ensureCanvas(bufferFinal, width, height);
    const ctx = final.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(roomImage, 0, 0, width, height);
    if (tileLayer) {
        ctx.globalAlpha = typeof tileLayerOpacity === 'number' ? tileLayerOpacity : 1;
        ctx.drawImage(tileLayer, 0, 0, width, height);
        ctx.globalAlpha = 1;
    }
    if (wallLayer) {
        ctx.globalAlpha = typeof tileLayerOpacity === 'number' ? tileLayerOpacity : 1;
        ctx.drawImage(wallLayer, 0, 0, width, height);
        ctx.globalAlpha = 1;
    }
    // Multiply blend disabled per user directive (remove shadows on walls and floor)
    if (false && multiplyBlend && multiplyStrength > 0 && (tileLayer || wallLayer)) {
        // Create a combined mask of all tiled areas
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = width;
        maskCanvas.height = height;
        const mCtx = maskCanvas.getContext('2d');
        if (tileLayer) mCtx.drawImage(tileLayer, 0, 0, width, height);
        if (wallLayer) mCtx.drawImage(wallLayer, 0, 0, width, height);

        // Create a cropped version of the room image for multiply blending
        const multiplySource = document.createElement('canvas');
        multiplySource.width = width;
        multiplySource.height = height;
        const msCtx = multiplySource.getContext('2d');
        msCtx.drawImage(roomImage, 0, 0, width, height);
        msCtx.globalCompositeOperation = 'destination-in';
        msCtx.drawImage(maskCanvas, 0, 0, width, height);
        msCtx.globalCompositeOperation = 'source-over';

        // Apply multiply only on the tiled areas
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = typeof multiplyStrength === 'number' ? multiplyStrength : 1;
        ctx.drawImage(multiplySource, 0, 0, width, height);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }

    destCtx.drawImage(final, 0, 0, width, height);
    return { bufferTileLayer: tileLayer, bufferFinal: final, bufferPattern: patternBuffer, bufferWallLayer: wallLayer, bufferWallPattern: wallPatternBuffer };
}

/**
 * Resize display canvas to match room resolution (buffer size). Call before render.
 * CSS can scale the element for layout; internal resolution stays full for 4K.
 */
export function setCanvasSize(canvas, width, height) {
    if (!canvas || width <= 0 || height <= 0) return;
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
}
