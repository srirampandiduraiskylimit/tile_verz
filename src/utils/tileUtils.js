import { TextureLoader } from "three";
import { DDSLoader } from "three/examples/jsm/loaders/DDSLoader";
import { getCachedTexture, setCachedTexture } from "../modules/visualizer/textures/textureCache";

const LAYOUTS = {
    straight: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        textures.forEach((tex, index) => {
            if (!tex.image) return;
            const x = index * baseWidth;
            ctx.drawImage(tex.image, x + groutSize / 2, groutSize / 2, baseWidth - groutSize, baseHeight - groutSize);
        });
    },
    brick: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const drawTile = (tex, x, y, w, h) => {
            if (!tex?.image) return;
            ctx.drawImage(tex.image, x + groutSize / 2, y + groutSize / 2, w - groutSize, h - groutSize);
        };
        drawTile(textures[0], 0, 0, baseWidth, baseHeight);
        const tex2 = textures[1] || textures[0];
        drawTile(tex2, -baseWidth / 2, baseHeight, baseWidth, baseHeight);
        drawTile(tex2, baseWidth / 2, baseHeight, baseWidth, baseHeight);
    },
    herringbone: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const drawTile = (tex, x, y, w, h, rotation = 0) => {
            if (!tex?.image) return;
            ctx.save();
            ctx.translate(x + w / 2, y + h / 2);
            ctx.rotate(rotation);
            ctx.drawImage(tex.image, -w / 2 + groutSize / 2, -h / 2 + groutSize / 2, w - groutSize, h - groutSize);
            ctx.restore();
        };
        const size = baseHeight;
        ctx.save();
        ctx.translate(baseHeight, baseHeight);
        ctx.rotate(Math.PI / 4);
        drawTile(textures[0], -size, -size / 2, size, size * 2);
        drawTile(textures[1] || textures[0], 0, -size, size * 2, size);
        ctx.restore();
    },
    basketweave: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const drawTile = (tex, x, y, w, h) => {
            if (!tex?.image) return;
            ctx.drawImage(tex.image, x + groutSize / 2, y + groutSize / 2, w - groutSize, h - groutSize);
        };
        const tex = textures;
        drawTile(tex[0], 0, 0, baseWidth / 2, baseHeight);
        drawTile(tex[0], baseWidth / 2, 0, baseWidth / 2, baseHeight);
        drawTile(tex[1] || tex[0], baseWidth, 0, baseWidth, baseHeight / 2);
        drawTile(tex[1] || tex[0], baseWidth, baseHeight / 2, baseWidth, baseHeight / 2);
        drawTile(tex[1] || tex[0], 0, baseHeight, baseWidth, baseHeight / 2);
        drawTile(tex[1] || tex[0], 0, baseHeight * 1.5, baseWidth, baseHeight / 2);
        drawTile(tex[0], baseWidth, baseHeight, baseWidth / 2, baseHeight);
        drawTile(tex[0], baseWidth * 1.5, baseHeight, baseWidth / 2, baseHeight);
    },
    diagonal: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        if (!textures[0]?.image) return;
        ctx.save();
        ctx.translate(baseWidth / 2, baseHeight / 2);
        ctx.rotate(Math.PI / 4);
        ctx.drawImage(textures[0].image, -baseWidth / 2 + groutSize / 2, -baseHeight / 2 + groutSize / 2, baseWidth - groutSize, baseHeight - groutSize);
        ctx.restore();
    },
    random: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                const tex = textures[Math.floor(Math.random() * textures.length)];
                if (tex?.image) ctx.drawImage(tex.image, i * baseWidth + groutSize / 2, j * baseHeight + groutSize / 2, baseWidth - groutSize, baseHeight - groutSize);
            }
        }
    },
    // Vertical stack: list order = BOTTOM to TOP on wall. First in list = bottom band, second = next up, last = top band.
    // tileSpans.weight = \"Rows\" per tile. If rows = [7,6] and global rows = 13,
    // pattern is: first 7 bands tile 1, then 6 bands tile 2, with grout between each band.
    row: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList) => {
        const n = textures.length;
        const grout = Math.max(0, Number(groutSize) || 0);
        const weight = (i) => Math.max(1, Math.round(Number(tileSpans?.[designList[i]?.layerId]?.weight ?? tileSpans?.[designList[i]?.name]?.weight ?? 1)));

        // Build a single stack based purely on configured rows (no automatic repeat block).
        // Example: weights [7,6] => totalRows = 13.
        const configuredRowCounts = designList.map((_, i) => weight(i));
        const totalRows = configuredRowCounts.reduce((a, b) => a + b, 0);
        const totalContentH = baseHeight * totalRows;
        const totalH = totalContentH + grout * (totalRows - 1);

        // Build list of texture indices per logical row (bottom to top).
        const rowTextureIndex = [];
        configuredRowCounts.forEach((count, texIdx) => {
            for (let r = 0; r < count; r++) rowTextureIndex.push(texIdx);
        });

        let currentY = totalH;
        for (let r = totalRows - 1; r >= 0; r--) {
            const texIdx = rowTextureIndex[r];
            const tex = textures[texIdx];
            if (!tex?.image) continue;
            currentY -= baseHeight;
            const drawH = Math.max(1, baseHeight - grout);
            ctx.drawImage(tex.image, grout / 2, currentY + grout / 2, baseWidth - grout, drawH);
            if (r > 0) currentY -= grout;
        }
    },
    stack: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList) => {
        LAYOUTS.row(ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList);
    },
    column: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList) => {
        const tileWeights = designList.map(d => tileSpans?.[d.layerId]?.weight ?? tileSpans?.[d.name]?.weight ?? 1);
        const totalWeight = tileWeights.reduce((a, b) => a + b, 0);
        let currentX = 0;
        textures.forEach((tex, i) => {
            if (!tex?.image) return;
            const w = (tileWeights[i] / totalWeight) * (baseWidth * textures.length);
            ctx.drawImage(tex.image, currentX + groutSize / 2, groutSize / 2, w - groutSize, baseHeight - groutSize);
            currentX += w;
        });
    },
    grid: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const n = textures.length;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const texIndex = (r + c) % n;
                const tex = textures[texIndex];
                if (tex?.image) ctx.drawImage(tex.image, c * baseWidth + groutSize / 2, r * baseHeight + groutSize / 2, baseWidth - groutSize, baseHeight - groutSize);
            }
        }
    }
};

function toPhysicalUnit(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    // Legacy presets sometimes use ft-sized values like 1, 2, 4.
    // Room-canvas assets use mm-sized values like 300, 600, 1200.
    if (n <= 20) return n * 304.8; // feet -> mm
    return n; // already mm (or close enough for proportional spacing)
}

function computeGroutPixels(groutSize, baseWidth, baseHeight, firstDesign) {
    const requested = Number(groutSize) || 0;
    if (requested <= 0) return 0;

    const tileW = toPhysicalUnit(firstDesign?.dimensions?.width);
    const tileH = toPhysicalUnit(firstDesign?.dimensions?.height);
    if (!tileW || !tileH) return requested;

    const pxPerMmX = baseWidth / tileW;
    const pxPerMmY = baseHeight / tileH;
    const pxPerMm = Math.min(pxPerMmX, pxPerMmY);
    const groutPx = requested * pxPerMm;

    // Keep grout valid even for tiny preview textures.
    return Math.max(0, Math.min(Math.round(groutPx), Math.floor(Math.min(baseWidth, baseHeight) * 0.35)));
}

export const generateTilePattern = async (designs, settings) => {
    try {
        const { layout, groutSize = 2, groutColor = '#808080', solidColor, tileSpans } = settings || {};
        const rawList = Array.isArray(designs) ? designs : [designs];
        const designList = rawList.filter((d) => d && (d.image || d.texture));

        if (solidColor) {
            const canvas = document.createElement("canvas");
            canvas.width = 64; canvas.height = 64;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = solidColor;
            ctx.fillRect(0, 0, 64, 64);
            return { canvas, count: 1, type: 'solid' };
        }

        if (designList.length === 0) return null;

        const textureLoader = new TextureLoader();
        const ddsLoader = new DDSLoader();

        const results = await Promise.allSettled(designList.map((design) => {
            const imageUrl = design.image || design.texture;
            if (!imageUrl || typeof imageUrl !== 'string') return Promise.reject(new Error("Design has no image"));
            const cached = getCachedTexture(imageUrl);
            if (cached) return Promise.resolve(cached);
            const isDDS = imageUrl.toLowerCase().endsWith('.dds');
            const loader = isDDS ? ddsLoader : textureLoader;
            return new Promise((resolve, reject) => {
                loader.load(imageUrl, (tex) => {
                    if (isDDS) {
                        const payload = { image: null, texture: tex, isDDS: true, width: tex.image?.width || 1024, height: tex.image?.height || 1024 };
                        setCachedTexture(imageUrl, payload);
                        resolve(payload);
                    }
                    else if (tex.image) {
                        setCachedTexture(imageUrl, tex);
                        resolve(tex);
                    }
                    else reject(new Error("No image in texture"));
                }, undefined, reject);
            });
        }));

        const textures = [];
        const validDesigns = [];
        results.forEach((r, i) => {
            if (r.status === 'fulfilled') {
                textures.push(r.value);
                validDesigns.push(designList[i]);
            }
        });
        if (textures.length === 0) return null;

        const allDDS = textures.every((t) => t.isDDS);
        if (allDDS && textures.length > 0) {
            const first = textures[0];
            return { texture: first.texture || first, baseWidth: first.width || 1024, baseHeight: first.height || 1024, type: 'dds' };
        }

        const forCanvas = textures.filter((t) => !t.isDDS);
        const forCanvasDesigns = validDesigns.filter((_, i) => !textures[i].isDDS);
        if (forCanvas.length === 0) return null;

        const baseWidth = forCanvas[0].image.naturalWidth || forCanvas[0].image.width || 512;
        const baseHeight = forCanvas[0].image.naturalHeight || forCanvas[0].image.height || 512;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        const effectiveGrout = computeGroutPixels(groutSize, baseWidth, baseHeight, forCanvasDesigns[0]);

        let unitW = 1, unitH = 1;
        if (layout === 'brick') { unitH = 2; }
        else if (layout === 'herringbone') { unitW = 2; unitH = 2; }
        else if (layout === 'basketweave') { unitW = 2; unitH = 2; }
        else if (layout === 'random') { unitW = 4; unitH = 4; }
        else if (layout === 'row' || layout === 'stack') {
            const rowWeight = (i) => Math.max(1, Math.round(Number(tileSpans?.[forCanvasDesigns[i]?.layerId]?.weight ?? tileSpans?.[forCanvasDesigns[i]?.name]?.weight ?? 1)));
            unitH = forCanvasDesigns.reduce((sum, _, i) => sum + rowWeight(i), 0);
        }
        else if (layout === 'column') { unitW = forCanvas.length; }
        else if (layout === 'grid') { unitW = forCanvas.length; unitH = forCanvas.length; }
        else { unitW = forCanvas.length; }

        let canvasHeight = baseHeight * unitH;
        if (layout === 'row' || layout === 'stack') {
            canvasHeight = baseHeight * unitH + effectiveGrout * Math.max(0, unitH - 1);
        }

        canvas.width = Math.max(1, baseWidth * unitW);
        canvas.height = Math.max(1, canvasHeight);
        ctx.fillStyle = groutColor || '#808080';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const drawFn = LAYOUTS[layout] || LAYOUTS.straight;
        drawFn(ctx, forCanvas, baseWidth, baseHeight, effectiveGrout, tileSpans, forCanvasDesigns);

        return { canvas, baseWidth, baseHeight, unitW, unitH, type: 'pattern' };
    } catch (e) { console.error("Pattern Gen Error:", e); return null; }
};

// --- Mask-based floor rendering (industry-standard pipeline) ---

export const FLOOR_CLASS_ID = 4;   // DeepLab ADE20k floor class
export const WALL_CLASS_ID = 0;    // DeepLab ADE20k wall class (often 0)

/**
 * Build a mask canvas from segmentation for a given class (floor, wall, etc.).
 * For destination-in: class pixels = opaque white (keep tiles), rest = transparent.
 */
export function buildMaskFromSegmentationForClass(segmentationMap, width, height, classId) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const imageData = ctx.createImageData(width, height);
    const data = imageData.data;
    for (let i = 0; i < segmentationMap.length; i++) {
        const match = segmentationMap[i] === classId;
        const v = match ? 255 : 0;
        data[i * 4] = v;
        data[i * 4 + 1] = v;
        data[i * 4 + 2] = v;
        data[i * 4 + 3] = match ? 255 : 0;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
}

/**
 * Build a floor mask canvas from segmentation map (same resolution as room).
 */
export function buildMaskFromSegmentation(segmentationMap, width, height) {
    return buildMaskFromSegmentationForClass(segmentationMap, width, height, FLOOR_CLASS_ID);
}

/**
 * Scale a mask canvas to target dimensions. Used when segmentation is at a different resolution than the room image.
 * Uses nearest-neighbor so the mask stays sharp (no blurry edges).
 */
export function scaleMaskToSize(maskCanvas, targetWidth, targetHeight) {
    if (!maskCanvas || targetWidth <= 0 || targetHeight <= 0) return null;
    if (maskCanvas.width === targetWidth && maskCanvas.height === targetHeight) return maskCanvas;
    const out = document.createElement("canvas");
    out.width = targetWidth;
    out.height = targetHeight;
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(maskCanvas, 0, 0, maskCanvas.width, maskCanvas.height, 0, 0, targetWidth, targetHeight);
    return out;
}

/**
 * Tilesdisplay.in-style: build mask from image alpha channel.
 * Transparent (or semi-transparent) pixels = tileable area = white in mask.
 * Opaque pixels = fixed content (furniture, etc.) = transparent in mask.
 * @param {HTMLImageElement|HTMLCanvasElement} img - Room image (PNG/WebP with alpha)
 * @param {number} width - Canvas width
 * @param {number} height - Canvas height
 * @param {number} alphaThreshold - Pixels with alpha < this are tileable (default 250)
 */
export function buildMaskFromImageAlpha(img, width, height, alphaThreshold = 250) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        const isTileable = a < alphaThreshold;
        const v = isTileable ? 255 : 0;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = isTileable ? 255 : 0;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
}

/**
 * Check if image has meaningful transparency (tilesdisplay.in-style asset).
 * Sample pixels; if any alpha < threshold, consider it maskable.
 */
export function imageHasTransparency(img, width, height, sampleStep = 32, alphaThreshold = 250) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let y = 0; y < height; y += sampleStep) {
        for (let x = 0; x < width; x += sampleStep) {
            const i = (y * width + x) * 4;
            if (data[i + 3] < alphaThreshold) return true;
        }
    }
    return false;
}

/**
 * Build a floor mask from 4 normalized points (0..1). Polygon = opaque white, rest = transparent.
 * For destination-in we need non-floor to have alpha 0 so tiles are discarded there.
 */
export function buildMaskFromPoints(points, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    // Leave canvas transparent (alpha 0) everywhere; we only draw the floor polygon as opaque white
    ctx.clearRect(0, 0, width, height);
    if (!points || points.length < 4) return canvas;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(points[0].x * width, points[0].y * height);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x * width, points[i].y * height);
    ctx.closePath();
    ctx.fill();
    return canvas;
}

/**
 * Reusable mask-based render pipeline. Renders room as base, then tiles only on floor region, then multiply for lighting.
 * All work is done on offscreen canvas(es) so only the final frame is drawn to destCtx (no flicker).
 *
 * Pipeline:
 * 1. Tile layer: draw repeating tile texture, then destination-in with mask → tiles only where mask is white.
 * 2. Composite: draw room image (base), then draw masked tile layer on top (source-over).
 * 3. Multiply with room image to preserve shadows and lighting.
 *
 * @param {CanvasRenderingContext2D} destCtx - Target context (e.g. main canvas)
 * @param {Object} options
 * @param {number} options.width - Buffer width (match room resolution)
 * @param {number} options.height - Buffer height
 * @param {HTMLImageElement} options.roomImage - Room photo
 * @param {HTMLCanvasElement} options.maskCanvas - Floor mask (black/white, same size as room)
 * @param {HTMLCanvasElement} [options.tilePatternCanvas] - Repeating tile pattern; if missing, only room is drawn
 * @param {HTMLCanvasElement} [options.offscreenCanvas] - Reusable offscreen for final composite; resized if needed
 * @param {HTMLCanvasElement} [options.tileLayerCanvas] - Reusable canvas for masked tiles; resized if needed
 * @param {boolean} [options.multiplyBlend=true] - Apply multiply pass for lighting
 */
export function renderMaskBasedPipeline(destCtx, options) {
    const { width, height, roomImage, maskCanvas, multiplyBlend = true } = options;
    let { tilePatternCanvas, offscreenCanvas, tileLayerCanvas } = options;
    if (!destCtx || !roomImage || width <= 0 || height <= 0) return { offscreenCanvas, tileLayerCanvas };

    const ensureSize = (c, w, h) => {
        if (!c || c.width !== w || c.height !== h) {
            const next = document.createElement("canvas");
            next.width = w;
            next.height = h;
            return next;
        }
        return c;
    };

    // 1. Build "tiles only on floor" layer: pattern then destination-in with mask (alpha 0 = discard, alpha 255 = keep)
    // If mask is wrong size, scale it so we still get floor-only tiles (e.g. segmentation at lower res)
    const maskW = maskCanvas?.width ?? 0;
    const maskH = maskCanvas?.height ?? 0;
    const maskToUse = maskCanvas && (maskW !== width || maskH !== height)
        ? scaleMaskToSize(maskCanvas, width, height)
        : maskCanvas;
    if (tilePatternCanvas && maskToUse) {
        tileLayerCanvas = ensureSize(tileLayerCanvas, width, height);
        const tctx = tileLayerCanvas.getContext("2d");
        tctx.clearRect(0, 0, width, height);
        const pattern = tctx.createPattern(tilePatternCanvas, "repeat");
        if (pattern) {
            tctx.fillStyle = pattern;
            tctx.fillRect(0, 0, width, height);
        }
        tctx.globalCompositeOperation = "destination-in";
        tctx.drawImage(maskToUse, 0, 0, width, height);
        tctx.globalCompositeOperation = "source-over";
    }

    // 2. Final composite: room as base, then masked tiles on top (source-over)
    offscreenCanvas = ensureSize(offscreenCanvas, width, height);
    const ctx = offscreenCanvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(roomImage, 0, 0, width, height);
    if (tileLayerCanvas) ctx.drawImage(tileLayerCanvas, 0, 0, width, height);

    // 3. Multiply by room to preserve shadows and lighting
    if (multiplyBlend) {
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(roomImage, 0, 0, width, height);
        ctx.globalCompositeOperation = "source-over";
    }

    destCtx.drawImage(offscreenCanvas, 0, 0, width, height);
    return { offscreenCanvas, tileLayerCanvas };
}

export const drawPerspectiveImage = (ctx, patternCanvas, points, subdivisions = 12) => {
    if (!patternCanvas || !points || points.length < 4) return;

    // We create a pattern and use it directly to avoid giant intermediate canvases
    const pattern = ctx.createPattern(patternCanvas, 'repeat');
    if (!pattern) return;

    const [p0, p1, p2, p3] = points;

    // Width and height for UV mapping - we'll treat the pattern as 1x1 in normalized UVs for simplicity
    // But we want it repeated multiple times across the floor.
    // Let's assume the floor repeats the pattern 8 times width-wise by default.
    const repeats = 8;

    for (let r = 0; r < subdivisions; r++) {
        const v0 = r / subdivisions;
        const v1 = (r + 1) / subdivisions;
        for (let c = 0; c < subdivisions; c++) {
            const u0 = c / subdivisions;
            const u1 = (c + 1) / subdivisions;

            const q0 = lerpQuad(p0, p1, p2, p3, u0, v0);
            const q1 = lerpQuad(p0, p1, p2, p3, u1, v0);
            const q2 = lerpQuad(p0, p1, p2, p3, u1, v1);
            const q3 = lerpQuad(p0, p1, p2, p3, u0, v1);

            // Draw two triangles per grid cell
            drawTriangleWithPattern(ctx, pattern, patternCanvas.width, patternCanvas.height,
                u0 * repeats, v0 * repeats, u1 * repeats, v0 * repeats, u0 * repeats, v1 * repeats,
                q0.x, q0.y, q1.x, q1.y, q3.x, q3.y);
            drawTriangleWithPattern(ctx, pattern, patternCanvas.width, patternCanvas.height,
                u1 * repeats, v0 * repeats, u1 * repeats, v1 * repeats, u0 * repeats, v1 * repeats,
                q1.x, q1.y, q2.x, q2.y, q3.x, q3.y);
        }
    }
};

function lerpQuad(p0, p1, p2, p3, u, v) {
    const x = (1 - u) * (1 - v) * p0.x + u * (1 - v) * p1.x + u * v * p2.x + (1 - u) * v * p3.x;
    const y = (1 - u) * (1 - v) * p0.y + u * (1 - v) * p1.y + u * v * p2.y + (1 - u) * v * p3.y;
    return { x, y };
}

function drawTriangleWithPattern(ctx, pattern, pw, ph, su0, sv0, su1, sv1, su2, sv2, dx0, dy0, dx1, dy1, dx2, dy2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(dx0, dy0);
    ctx.lineTo(dx1, dy1);
    ctx.lineTo(dx2, dy2);
    ctx.closePath();
    ctx.clip();

    // The logic here is to find an affine transform that maps (su*pw, sv*ph) to (dx, dy)
    const sx0 = su0 * pw, sy0 = sv0 * ph;
    const sx1 = su1 * pw, sy1 = sv1 * ph;
    const sx2 = su2 * pw, sy2 = sv2 * ph;

    const den = (sx0 - sx2) * (sy1 - sy2) - (sx1 - sx2) * (sy0 - sy2);
    if (Math.abs(den) < 1e-6) { ctx.restore(); return; }

    const a = ((dx0 - dx2) * (sy1 - sy2) - (dx1 - dx2) * (sy0 - sy2)) / den;
    const b = ((dx1 - dx2) * (sy0 - sy2) - (dx0 - dx2) * (sy1 - sy2)) / den;
    const c = dx2 - a * sx2 - b * sy2;
    const d = ((dy0 - dy2) * (sy1 - sy2) - (dy1 - dy2) * (sy0 - sy2)) / den;
    const e = ((dy1 - dy2) * (sy0 - sy2) - (dy0 - dy2) * (sy1 - sy2)) / den;
    const f = dy2 - d * sx2 - e * sy2;

    ctx.transform(a, d, b, e, c, f);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, pw * 100, ph * 100); // Fill a large enough area (repeats handled by pattern)
    ctx.restore();
}
