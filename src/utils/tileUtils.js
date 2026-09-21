import {
    TextureLoader,
    WebGLRenderer,
    Scene,
    OrthographicCamera,
    Mesh,
    PlaneGeometry,
    MeshBasicMaterial,
    LinearFilter,
    SRGBColorSpace,
} from "three";
import { DDSLoader } from "three/examples/jsm/loaders/DDSLoader";
import { getCachedTexture, setCachedTexture } from "../modules/visualizer/textures/textureCache";

/** Rasterize a THREE texture (e.g. compressed DDS) to a canvas so 2D row patterns can draw every band. */
function rasterizeTextureToCanvas(mapTexture, pixelW, pixelH) {
    const maxDim = 2048;
    const w = Math.min(maxDim, Math.max(1, Math.round(Number(pixelW) || 1024)));
    const h = Math.min(maxDim, Math.max(1, Math.round(Number(pixelH) || 1024)));
    const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = SRGBColorSpace;
    if (mapTexture.colorSpace !== undefined) mapTexture.colorSpace = SRGBColorSpace;
    mapTexture.minFilter = LinearFilter;
    mapTexture.magFilter = LinearFilter;
    mapTexture.needsUpdate = true;
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;
    const geometry = new PlaneGeometry(2, 2);
    const material = new MeshBasicMaterial({ map: mapTexture });
    const mesh = new Mesh(geometry, material);
    scene.add(mesh);
    renderer.render(scene, camera);
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (_) {}
    ctx.drawImage(renderer.domElement, 0, 0);
    renderer.dispose();
    material.dispose();
    geometry.dispose();
    return out;
}

/** @param {number|{gx:number,gy:number}} g */
function groutXY(g) {
    if (g && typeof g === 'object' && Number.isFinite(g.gx) && Number.isFinite(g.gy)) {
        return { gx: Math.max(0, g.gx), gy: Math.max(0, g.gy) };
    }
    const v = Math.max(0, Number(g) || 0);
    return { gx: v, gy: v };
}

/** Legacy catalog used whole/half feet (1–4 ft). Values like 20 were wrongly treated as 20 ft; 200×200 mm must stay mm. */
export function toTileDimensionMm(value) {
    if (value == null) return null;
    if (typeof value === 'string') {
        const match = value.match(/^(\d+(?:\.\d+)?)/);
        if (match) value = match[1];
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    const legacyFeet = [1, 1.5, 2, 2.5, 3, 3.5, 4];
    if (legacyFeet.some((f) => Math.abs(f - n) < 1e-9)) return n * 304.8;
    // Dimensions between 4 and 48 are inches (e.g., 6", 8", 12", 16", 18", 24", 30", 36", 48") -> convert to mm
    if (n >= 4 && n <= 48) return n * 25.4;
    return n;
}

/** Parse tile size from string (e.g. "300x450", "300 x 450 MM", "400x400", "200x200"), object ({width, height}), or tile object. */
export function parseTileSizeMm(value) {
    if (value == null) return null;
    if (typeof value === 'object') {
        const strVal = value.dimensions ?? value.tileSizeMm ?? value.size ?? value.tileSize ?? value.sizeMm ?? value.label ?? value.name ?? value.description;
        if (strVal && (typeof strVal === 'string' || (typeof strVal === 'object' && strVal !== value))) {
            const inner = parseTileSizeMm(strVal);
            if (inner) return inner;
        }
        const w = toTileDimensionMm(value.width ?? value.w ?? value.x);
        const h = toTileDimensionMm(value.height ?? value.h ?? value.y);
        if (w != null && h != null) return { width: w, height: h };
        if (w != null) return { width: w, height: w };
        if (h != null) return { width: h, height: h };
    }
    if (typeof value === 'string') {
        const match = value.match(/(\d+(?:\.\d+)?)\s*[:xX*,\/]\s*(\d+(?:\.\d+)?)/);
        if (match) {
            const w = toTileDimensionMm(match[1]);
            const h = toTileDimensionMm(match[2]);
            if (w != null && h != null) return { width: w, height: h };
        }
    }
    const single = toTileDimensionMm(value);
    if (single != null && single > 0) {
        return { width: single, height: single };
    }
    return null;
}

/** Tile extents on wall or floor maintaining true catalog specified aspect ratio and orientation. */
function wallExtentsForHorizontalLayout(design) {
    const parsed = parseTileSizeMm(design?.dimensions || design?.tileSizeMm);
    const rawW = parsed?.width ?? toTileDimensionMm(design?.dimensions?.width);
    const rawH = parsed?.height ?? toTileDimensionMm(design?.dimensions?.height);
    const w = rawW != null && rawW > 0 ? rawW : 300;
    const h = rawH != null && rawH > 0 ? rawH : 450;

    const forceHoriz = Boolean(design?.orientHorizontal || design?.forceHorizontal);
    const widthMm = forceHoriz ? Math.max(w, h) : w;
    const heightMm = forceHoriz ? Math.min(w, h) : h;

    return {
        widthMm,
        heightMm,
        needsImageRotate90: forceHoriz && w < h,
        rawWidthMm: w,
        rawHeightMm: h,
    };
}

/** Rotate portrait catalog bitmap 90° CW if requested. */
function applyWallHorizontalTileTexture(texObj, design) {
    if (!texObj?.image || !design) return texObj;
    const { needsImageRotate90 } = wallExtentsForHorizontalLayout(design);
    const img = texObj.image;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const rotateForDraw = needsImageRotate90 && iw < ih;
    if (!rotateForDraw) return texObj;
    const rc = document.createElement('canvas');
    rc.width = ih;
    rc.height = iw;
    const rtx = rc.getContext('2d');
    rtx.translate(ih, 0);
    rtx.rotate(Math.PI / 2);
    rtx.drawImage(img, 0, 0);
    return { image: rc };
}

function designWithWallHorizontalCatalogMm(design) {
    if (!design) return design;
    const { widthMm, heightMm } = wallExtentsForHorizontalLayout(design);
    return { ...design, dimensions: { ...(design.dimensions || {}), width: widthMm, height: heightMm } };
}

const GROUT_MAX_FRACTION = 0.12;

/** Grout thickness in pattern pixels: X / Y from tile width & height in mm (or legacy ft presets). */
function computeGroutPixelsXY(groutMm, baseWidth, baseHeight, design) {
    const requested = Number(groutMm) || 0;
    if (requested <= 0) return { gx: 0, gy: 0 };

    const tileW = toTileDimensionMm(design?.dimensions?.width);
    const tileH = toTileDimensionMm(design?.dimensions?.height);
    const defaultMm = 600;
    if (!tileW || !tileH) {
        const g = Math.max(0, Math.min(Math.round(requested * (baseWidth / defaultMm)), Math.floor(baseWidth * GROUT_MAX_FRACTION)));
        const gy = Math.max(0, Math.min(Math.round(requested * (baseHeight / defaultMm)), Math.floor(baseHeight * GROUT_MAX_FRACTION)));
        return { gx: g, gy };
    }

    const gx = Math.max(0, Math.min(Math.round(requested * (baseWidth / tileW)), Math.floor(baseWidth * GROUT_MAX_FRACTION)));
    const gy = Math.max(0, Math.min(Math.round(requested * (baseHeight / tileH)), Math.floor(baseHeight * GROUT_MAX_FRACTION)));
    return { gx, gy };
}

function buildRowJointGys(groutMm, totalRows, selectedRows, rowTextureIndex, designs, baseWidth, baseHeight) {
    const joints = [];
    const gyForTexIdx = (tIdx) => {
        const d = designs[tIdx];
        if (!d) return 0;
        return computeGroutPixelsXY(groutMm, baseWidth, baseHeight, d).gy;
    };
    for (let j = 0; j < totalRows - 1; j++) {
        const hasLower = j < selectedRows;
        const hasUpper = j + 1 < selectedRows;
        if (hasLower && hasUpper) {
            const ia = rowTextureIndex[j];
            const ib = rowTextureIndex[j + 1];
            joints.push(Math.round((gyForTexIdx(ia) + gyForTexIdx(ib)) / 2));
        } else if (hasLower) {
            joints.push(gyForTexIdx(rowTextureIndex[j]));
        } else if (hasUpper) {
            joints.push(gyForTexIdx(rowTextureIndex[j + 1]));
        } else {
            joints.push(0);
        }
    }
    return joints;
}

function drawTileSeamless(ctx, img, dx, dy, dw, dh, isSeamless = true) {
    if (!img) return;
    const iw = img.naturalWidth || img.width || 512;
    const ih = img.naturalHeight || img.height || 512;
    if (isSeamless && iw > 10 && ih > 10) {
        const cropX = Math.max(1, Math.round(iw * 0.02));
        const cropY = Math.max(1, Math.round(ih * 0.02));
        const cropW = Math.max(1, iw - 2 * cropX);
        const cropH = Math.max(1, ih - 2 * cropY);
        ctx.drawImage(img, cropX, cropY, cropW, cropH, dx, dy, dw + 1.0, dh + 1.0);
    } else {
        ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw + (isSeamless ? 1.0 : 0), dh + (isSeamless ? 1.0 : 0));
    }
}

const LAYOUTS = {
    straight: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const { gx, gy } = groutXY(groutSize);
        textures.forEach((tex, index) => {
            if (!tex.image) return;
            const x = index * baseWidth;
            drawTileSeamless(ctx, tex.image, x + gx / 2, gy / 2, baseWidth - gx, baseHeight - gy, gx === 0 && gy === 0);
        });
    },
    brick: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const { gx, gy } = groutXY(groutSize);
        const gIso = Math.round((gx + gy) / 2);
        const drawTile = (tex, x, y, w, h) => {
            if (!tex?.image) return;
            drawTileSeamless(ctx, tex.image, x + gIso / 2, y + gIso / 2, w - gIso, h - gIso, gIso === 0);
        };
        drawTile(textures[0], 0, 0, baseWidth, baseHeight);
        const tex2 = textures[1] || textures[0];
        drawTile(tex2, -baseWidth / 2, baseHeight, baseWidth, baseHeight);
        drawTile(tex2, baseWidth / 2, baseHeight, baseWidth, baseHeight);
    },
    herringbone: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const { gx, gy } = groutXY(groutSize);
        const gIso = Math.round((gx + gy) / 2);
        const drawTile = (tex, x, y, w, h, rotation = 0) => {
            if (!tex?.image) return;
            ctx.save();
            ctx.translate(x + w / 2, y + h / 2);
            ctx.rotate(rotation);
            ctx.drawImage(tex.image, -w / 2 + gIso / 2, -h / 2 + gIso / 2, w - gIso, h - gIso);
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
        const { gx, gy } = groutXY(groutSize);
        const gIso = Math.round((gx + gy) / 2);
        const drawTile = (tex, x, y, w, h) => {
            if (!tex?.image) return;
            ctx.drawImage(tex.image, x + gIso / 2, y + gIso / 2, w - gIso, h - gIso);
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
        const { gx, gy } = groutXY(groutSize);
        ctx.save();
        ctx.translate(baseWidth / 2, baseHeight / 2);
        ctx.rotate(Math.PI / 4);
        ctx.drawImage(textures[0].image, -baseWidth / 2 + gx / 2, -baseHeight / 2 + gy / 2, baseWidth - gx, baseHeight - gy);
        ctx.restore();
    },
    random: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const { gx, gy } = groutXY(groutSize);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                const tex = textures[Math.floor(Math.random() * textures.length)];
                if (tex?.image) ctx.drawImage(tex.image, i * baseWidth + gx / 2, j * baseHeight + gy / 2, baseWidth - gx, baseHeight - gy);
            }
        }
    },
    // Vertical stack: list order = BOTTOM to TOP on wall. First in list = bottom band, second = next up, last = top band.
    // tileSpans.weight = \"Rows\" per tile. If rows = [7,6] and global rows = 13,
    // pattern is: first 7 bands tile 1, then 6 bands tile 2, with grout between each band.
    row: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList, options = {}) => {
        const weight = (i) => Math.max(1, Math.round(Number(tileSpans?.[designList[i]?.layerId]?.weight ?? tileSpans?.[designList[i]?.name]?.weight ?? 1)));

        const configuredRowCounts = designList.map((_, i) => weight(i));
        const selectedRows = configuredRowCounts.reduce((a, b) => a + b, 0);
        const totalRows = Math.max(selectedRows, Math.max(1, Number(options?.totalRows) || selectedRows));
        const jointGys = Array.isArray(options?.jointGys) && options.jointGys.length === totalRows - 1
            ? options.jointGys
            : Array.from({ length: Math.max(0, totalRows - 1) }, () => groutXY(groutSize).gy);

        const totalContentH = baseHeight * totalRows;
        const jointSum = jointGys.reduce((a, b) => a + b, 0);
        const totalH = totalContentH + jointSum;

        // Build selected tile list per row, bottom to top.
        const rowTextureIndex = [];
        configuredRowCounts.forEach((count, texIdx) => {
            for (let r = 0; r < count; r++) rowTextureIndex.push(texIdx);
        });

        const gxForTexIdx = (texIdx) => {
            if (texIdx == null || !textures[texIdx]?.image) return groutXY(groutSize).gx;
            return computeGroutPixelsXY(options?.groutMm ?? 0, baseWidth, baseHeight, designList[texIdx]).gx;
        };

        let currentY = totalH;
        for (let rowFromBottom = 0; rowFromBottom < totalRows; rowFromBottom++) {
            currentY -= baseHeight;
            const texIdx = rowFromBottom < selectedRows ? rowTextureIndex[rowFromBottom] : null;
            const tex = texIdx == null ? null : textures[texIdx];
            const gx = gxForTexIdx(texIdx);
            const jointBelow = rowFromBottom === 0 ? 0 : jointGys[rowFromBottom - 1];
            const jointAbove = rowFromBottom >= totalRows - 1 ? 0 : jointGys[rowFromBottom];
            const insetBottom = rowFromBottom === 0 ? 0 : jointBelow / 2;
            const insetTop = rowFromBottom === totalRows - 1 ? 0 : jointAbove / 2;
            if (tex?.image) {
                const drawY = currentY + insetTop;
                const drawH = Math.max(1, baseHeight - insetTop - insetBottom);
                const isNoGrout = (groutSize?.gy === 0 || groutSize === 0) && gx === 0;
                drawTileSeamless(ctx, tex.image, gx / 2, drawY, baseWidth - gx, drawH, isNoGrout);
            }
            if (rowFromBottom < totalRows - 1) currentY -= jointGys[rowFromBottom];
        }
    },
    stack: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList, options = {}) => {
        LAYOUTS.row(ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList, options);
    },
    column: (ctx, textures, baseWidth, baseHeight, groutSize, tileSpans, designList) => {
        const { gx, gy } = groutXY(groutSize);
        const tileWeights = designList.map(d => tileSpans?.[d.layerId]?.weight ?? tileSpans?.[d.name]?.weight ?? 1);
        const totalWeight = tileWeights.reduce((a, b) => a + b, 0);
        let currentX = 0;
        textures.forEach((tex, i) => {
            if (!tex?.image) return;
            const w = (tileWeights[i] / totalWeight) * (baseWidth * textures.length);
            ctx.drawImage(tex.image, currentX + gx / 2, gy / 2, w - gx, baseHeight - gy);
            currentX += w;
        });
    },
    grid: (ctx, textures, baseWidth, baseHeight, groutSize) => {
        const { gx, gy } = groutXY(groutSize);
        const n = textures.length;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const texIndex = (r + c) % n;
                const tex = textures[texIndex];
                if (tex?.image) drawTileSeamless(ctx, tex.image, c * baseWidth + gx / 2, r * baseHeight + gy / 2, baseWidth - gx, baseHeight - gy, gx === 0 && gy === 0);
            }
        }
    }
};

export const generateTilePattern = async (designs, settings) => {
    try {
        const {
            layout, groutSize = 0, groutColor = 'transparent', solidColor, tileSpans, progressiveRows = false, totalRows = 0,
            wallMaxTileCourses = 0,
        } = settings || {};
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
        textureLoader.setCrossOrigin('anonymous');
        const ddsLoader = new DDSLoader();
        if (typeof ddsLoader.setCrossOrigin === 'function') {
            ddsLoader.setCrossOrigin('anonymous');
        }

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

        for (let ti = 0; ti < textures.length; ti++) {
            const entry = textures[ti];
            if (entry?.isDDS && entry.texture) {
                try {
                    const tw = entry.texture.image?.width || entry.width || 1024;
                    const th = entry.texture.image?.height || entry.height || 1024;
                    const raster = rasterizeTextureToCanvas(entry.texture, tw, th);
                    textures[ti] = { image: raster };
                } catch (e) {
                    console.warn("DDS rasterize failed", e);
                }
            }
        }

        // Walls and floors: long catalog side along pattern X, short side along Y (e.g. 300×450 → wide tile).
        for (let ti = 0; ti < textures.length; ti++) {
            const d = validDesigns[ti];
            if (textures[ti]?.image && d) {
                textures[ti] = applyWallHorizontalTileTexture(textures[ti], d);
            }
        }

        const forCanvas = textures.filter((t) => t?.image && !t.isDDS);
        const forCanvasDesigns = validDesigns.filter((_, i) => {
            const t = textures[i];
            return t?.image && !t.isDDS;
        });
        if (forCanvas.length === 0) return null;

        const forCanvasDesignsMm = forCanvasDesigns.map(designWithWallHorizontalCatalogMm);

        const rawW = forCanvas[0].image.naturalWidth || forCanvas[0].image.width || 1024;
        const rawH = forCanvas[0].image.naturalHeight || forCanvas[0].image.height || 1024;
        const hdScale = Math.max(1, 1024 / Math.min(rawW, rawH));
        const baseWidth = Math.round(rawW * hdScale);
        const baseHeight = Math.round(rawH * hdScale);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = 'high'; } catch (_) { }

        const groutMm = Number(groutSize) || 0;
        const effectiveGroutXY = computeGroutPixelsXY(groutMm, baseWidth, baseHeight, forCanvasDesignsMm[0] || forCanvasDesigns[0]);

        const rowWeight = (i) => Math.max(1, Math.round(Number(tileSpans?.[forCanvasDesigns[i]?.layerId]?.weight ?? tileSpans?.[forCanvasDesigns[i]?.name]?.weight ?? 1)));
        const selectedRowCount = (layout === 'row' || layout === 'stack')
            ? forCanvasDesigns.reduce((sum, _, i) => sum + rowWeight(i), 0)
            : 0;

        let unitW = 1, unitH = 1;
        if (layout === 'brick') { unitH = 2; }
        else if (layout === 'herringbone') { unitW = 2; unitH = 2; }
        else if (layout === 'basketweave') { unitW = 2; unitH = 2; }
        else if (layout === 'random') { unitW = 4; unitH = 4; }
        else if (layout === 'row' || layout === 'stack') {
            const configuredRows = Math.max(1, Number(totalRows) || 0);
            unitH = progressiveRows ? Math.max(selectedRowCount, configuredRows || selectedRowCount) : selectedRowCount;
        }
        else if (layout === 'column') { unitW = forCanvas.length; }
        else if (layout === 'grid') { unitW = forCanvas.length; unitH = forCanvas.length; }
        else { unitW = forCanvas.length; }

        let jointGysForRow = null;
        /** @type {number[]|null} */
        let rowTextureIndex = null;
        let canvasHeight = baseHeight * unitH;
        if (layout === 'row' || layout === 'stack') {
            const configuredRowCounts = forCanvasDesigns.map((_, i) => rowWeight(i));
            rowTextureIndex = [];
            configuredRowCounts.forEach((count, texIdx) => {
                for (let r = 0; r < count; r++) rowTextureIndex.push(texIdx);
            });
            jointGysForRow = buildRowJointGys(groutMm, unitH, selectedRowCount, rowTextureIndex, forCanvasDesignsMm, baseWidth, baseHeight);
            canvasHeight = baseHeight * unitH + jointGysForRow.reduce((a, b) => a + b, 0);
        }

        canvas.width = Math.max(1, baseWidth * unitW);
        canvas.height = Math.max(1, canvasHeight);
        if (groutMm > 0 && groutColor && groutColor !== 'transparent') {
            ctx.fillStyle = groutColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        const drawFn = LAYOUTS[layout] || LAYOUTS.straight;
        const drawOptions = {
            totalRows: Number(totalRows) || 0,
            groutMm,
            ...(jointGysForRow ? { jointGys: jointGysForRow } : {}),
        };
        drawFn(ctx, forCanvas, baseWidth, baseHeight, effectiveGroutXY, tileSpans, forCanvasDesignsMm, drawOptions);

        let patternPhysicalHeightMm = 0;
        let patternBandCount = 0;
        if ((layout === 'row' || layout === 'stack') && selectedRowCount >= 1 && rowTextureIndex?.length) {
            patternBandCount = selectedRowCount;
            for (let i = 0; i < selectedRowCount; i++) {
                const tIdx = rowTextureIndex[i];
                const d = forCanvasDesigns[tIdx];
                patternPhysicalHeightMm += wallExtentsForHorizontalLayout(d).heightMm;
            }
            patternPhysicalHeightMm += groutMm * Math.max(0, selectedRowCount - 1);
        }

        let outCanvas = canvas;
        // Progressive row: clear unused top. When wallMaxTileCourses > 0, crop to filled bands so the stack can repeat vertically.
        if (progressiveRows && (layout === 'row' || layout === 'stack') && selectedRowCount >= 1 && jointGysForRow?.length) {
            let bottomOccupied = selectedRowCount * baseHeight;
            for (let j = 0; j < selectedRowCount - 1; j++) {
                bottomOccupied += jointGysForRow[j];
            }
            const topClearH = Math.max(0, canvas.height - bottomOccupied);
            if (topClearH > 0) {
                ctx.clearRect(0, 0, canvas.width, topClearH);
            }
            if (Number(wallMaxTileCourses) > 0 && bottomOccupied > 0 && bottomOccupied < canvas.height) {
                const c2 = document.createElement('canvas');
                c2.width = canvas.width;
                c2.height = bottomOccupied;
                c2.getContext('2d').drawImage(canvas, 0, canvas.height - bottomOccupied, canvas.width, bottomOccupied, 0, 0, canvas.width, bottomOccupied);
                outCanvas = c2;
            }
        }

        // Progressive without a course cap: one strip on the wall; no vertical repeat metadata → repeatsY = 1 (legacy stretch).
        if (progressiveRows && (layout === 'row' || layout === 'stack') && !(Number(wallMaxTileCourses) > 0)) {
            patternPhysicalHeightMm = 0;
            patternBandCount = 0;
        }

        return {
            canvas: outCanvas,
            baseWidth,
            baseHeight,
            unitW,
            unitH,
            type: 'pattern',
            patternPhysicalHeightMm,
            patternBandCount,
        };
    } catch (e) { console.error("Pattern Gen Error:", e); return null; }
};

/** Calibrated wall for tile math (matches textureMapper ROOM_CALIBRATION_FT). */
const CAL_FT_MM = 304.8;
export const ROOM_WALL_MM = {
    width: 18 * CAL_FT_MM,
    height: 10 * CAL_FT_MM,
};

/**
 * Wall placement: longer catalog side runs horizontally (X), shorter vertically (row height).
 * e.g. 300×450 mm → widthMm 450, heightMm 300. needsImageRotate90 when catalog width < height
 * (portrait label); rotate texture only if the bitmap is still portrait (iw < ih).
 */
export function normalizeWallTileExtentsMm(design) {
    return wallExtentsForHorizontalLayout(design);
}

/**
 * How many vertical tile rows and horizontal tiles fit on the calibrated wall (mm).
 * Arguments may be raw catalog width/height; layout uses max along wall width, min as course height.
 */
export function computeWallTileGrid(tileWmm, tileHmm, groutMm) {
    const g = Math.max(0, Number(groutMm) || 0);
    const a = Math.max(1, Number(tileWmm) || 300);
    const b = Math.max(1, Number(tileHmm) || 450);
    const tw = Math.max(a, b);
    const th = Math.min(a, b);
    const wallWmm = ROOM_WALL_MM.width;
    const wallHmm = ROOM_WALL_MM.height;
    const pitchX = tw + g;
    const pitchY = th + g;
    return {
        wallWmm,
        wallHmm,
        totalRows: Math.ceil(wallHmm / pitchY),
        tilesPerRow: Math.ceil(wallWmm / pitchX),
        pitchX,
        pitchY,
        tileWmm: tw,
        tileHmm: th,
    };
}

/**
 * Whether one more horizontal row can fit on the calibrated bathroom wall (mm stack from floor),
 * including optional bottom skip courses and grout between rows. Supports mixed row heights.
 */
export function canPlaceNextBathroomWallRow(existingDesigns, candidateTile, settings = {}) {
    const groutMm = settings?.groutSize != null ? Math.max(0, Number(settings.groutSize)) : 0;
    const rawSkip = settings.wallSkipBottomCourses;
    const skipCourses = rawSkip == null || rawSkip === ''
        ? 0
        : Math.max(0, Math.round(Number(rawSkip)));
    const wallHmm = ROOM_WALL_MM.height;
    const list = Array.isArray(existingDesigns) ? existingDesigns : [];
    const refH = list.length
        ? normalizeWallTileExtentsMm(list[0]).heightMm
        : normalizeWallTileExtentsMm(candidateTile).heightMm;
    const skipGapMm = skipCourses * (refH + groutMm);
    let topOfLastRowMm = skipGapMm;
    for (let ri = 0; ri < list.length; ri++) {
        const th = normalizeWallTileExtentsMm(list[ri]).heightMm;
        topOfLastRowMm += th;
        if (ri < list.length - 1) topOfLastRowMm += groutMm;
    }
    const nextTh = normalizeWallTileExtentsMm(candidateTile).heightMm;
    const groutBeforeNext = list.length ? groutMm : 0;
    const topOfNewRowMm = topOfLastRowMm + groutBeforeNext + nextTh;
    return topOfLastRowMm < wallHmm;
}

/**
 * Bathroom wall: one user click = one horizontal row; each row repeats the chosen texture
 * tilesPerRow times with grout. Canvas matches full wall mm; only placed rows + bottom skip are drawn (top stays clear).
 */
export async function generateBathroomPlacedRowsPattern(designs, settings = {}) {
    const designList = Array.isArray(designs) ? designs.filter((d) => d && (d.image || d.texture)) : [];
    if (designList.length === 0) return null;

    const groutMm = settings?.groutSize != null ? Math.max(0, Number(settings.groutSize)) : 0;
    const groutColor = settings.groutColor || 'transparent';
    const wallWmm = ROOM_WALL_MM.width;
    const wallHmm = ROOM_WALL_MM.height;
    const rawSkip = settings.wallSkipBottomCourses;
    const skipCourses = rawSkip == null || rawSkip === ''
        ? 0
        : Math.max(0, Math.round(Number(rawSkip)));

    const maxPx = 2048;
    const pxPerMm = Math.min(maxPx / wallWmm, maxPx / wallHmm);
    const canvasW = Math.max(1, Math.round(wallWmm * pxPerMm));
    const canvasH = Math.max(1, Math.round(wallHmm * pxPerMm));

    const textureLoader = new TextureLoader();
    const ddsLoader = new DDSLoader();

    const loadOne = (design) => {
        const imageUrl = design.image || design.texture;
        if (!imageUrl || typeof imageUrl !== 'string') return Promise.reject(new Error('no url'));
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
                } else if (tex.image) {
                    setCachedTexture(imageUrl, tex);
                    resolve(tex);
                } else reject(new Error('No image'));
            }, undefined, reject);
        });
    };

    const settled = await Promise.allSettled(designList.map((d) => loadOne(d)));
    /** @type {{ design: object, image: CanvasImageSource }[]} */
    const rows = [];
    settled.forEach((r, i) => {
        if (r.status !== 'fulfilled') return;
        let entry = r.value;
        if (entry?.isDDS && entry.texture) {
            try {
                const tw = entry.texture.image?.width || entry.width || 1024;
                const th = entry.texture.image?.height || entry.height || 1024;
                entry = { image: rasterizeTextureToCanvas(entry.texture, tw, th) };
            } catch (e) {
                console.warn('Bathroom row DDS rasterize failed', e);
                return;
            }
        }
        if (!entry?.image) return;
        rows.push({ design: designList[i], image: entry.image });
    });
    if (rows.length === 0) return null;

    const refH = normalizeWallTileExtentsMm(rows[0].design).heightMm;
    const skipGapMm = skipCourses * (refH + groutMm);

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvasW, canvasH);

    /** Distance from wall bottom (floor) to bottom edge of current row of tiles (mm). */
    let rowBottomEdgeMm = skipGapMm;
    for (let ri = 0; ri < rows.length; ri++) {
        const { design, image } = rows[ri];
        const { widthMm: twMm, heightMm: thMm, needsImageRotate90 } = normalizeWallTileExtentsMm(design);
        const tilesPerRow = Math.ceil(wallWmm / (twMm + groutMm));
        const wPx = twMm * pxPerMm;
        const hPx = thMm * pxPerMm;
        const gPx = groutMm * pxPerMm;

        const yTopPx = canvasH - (rowBottomEdgeMm + thMm) * pxPerMm;
        const yH = hPx;
        const iw = image.naturalWidth || image.width;
        const ih = image.naturalHeight || image.height;
        const rotateForDraw = needsImageRotate90 && iw < ih;
        let drawSource = image;
        let srcFullW = iw;
        let srcFullH = ih;
        if (rotateForDraw) {
            const rc = document.createElement('canvas');
            rc.width = ih;
            rc.height = iw;
            const rtx = rc.getContext('2d');
            rtx.translate(ih, 0);
            rtx.rotate(Math.PI / 2);
            rtx.drawImage(image, 0, 0);
            drawSource = rc;
            srcFullW = rc.width;
            srcFullH = rc.height;
        }

        for (let c = 0; c < tilesPerRow; c++) {
            const xPx = c * (wPx + gPx);
            if (xPx >= canvasW) break;
            let drawW = Math.min(wPx, canvasW - xPx);
            if (drawW <= 0) break;
            if (gPx === 0) {
                drawW = Math.min(drawW + 1.0, canvasW - xPx);
            }
            const drawH = (gPx === 0) ? yH + 1.0 : yH;
            const isNoGrout = gPx === 0;

            drawTileSeamless(ctx, drawSource, xPx, yTopPx, drawW, drawH, isNoGrout);
            if (gPx > 0 && c < tilesPerRow - 1) {
                const gx = xPx + drawW;
                const gw = Math.min(gPx, canvasW - gx);
                if (gw > 0 && groutColor && groutColor !== 'transparent') {
                    ctx.fillStyle = groutColor;
                    ctx.fillRect(gx, yTopPx, gw, yH);
                }
            }
        }

        rowBottomEdgeMm += thMm;
        if (gPx > 0 && ri < rows.length - 1) {
            const yBand = canvasH - (rowBottomEdgeMm + groutMm) * pxPerMm;
            if (groutColor && groutColor !== 'transparent') {
                ctx.fillStyle = groutColor;
                ctx.fillRect(0, yBand, canvasW, gPx);
            }
            rowBottomEdgeMm += groutMm;
        }
    }

    let placedHmm = skipGapMm;
    for (let i = 0; i < rows.length; i++) {
        const thMm = normalizeWallTileExtentsMm(rows[i].design).heightMm;
        placedHmm += thMm + (i < rows.length - 1 ? groutMm : 0);
    }

    return {
        canvas,
        type: 'pattern',
        patternPhysicalHeightMm: wallHmm,
        patternBandCount: rows.length,
        bathroomPlacedRowsMeta: { placedHmm, skipGapMm, rowCount: rows.length },
    };
}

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
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(roomImage, 0, 0, width, height);
    if (tileLayerCanvas) ctx.drawImage(tileLayerCanvas, 0, 0, width, height);

    // 3. Multiply by room to preserve shadows and lighting only on the tiled areas
    if (multiplyBlend && tileLayerCanvas) {
        const multiplySource = document.createElement('canvas');
        multiplySource.width = width;
        multiplySource.height = height;
        const msCtx = multiplySource.getContext('2d');
        msCtx.drawImage(roomImage, 0, 0, width, height);
        msCtx.globalCompositeOperation = 'destination-in';
        msCtx.drawImage(tileLayerCanvas, 0, 0, width, height);
        msCtx.globalCompositeOperation = 'source-over';

        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(multiplySource, 0, 0, width, height);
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
