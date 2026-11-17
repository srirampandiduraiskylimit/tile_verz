import * as THREE from "three";

// In-memory cache for generated tile textures to ensure instant switching with 0 lag
const textureCache = new Map();

/**
 * Creates high-resolution, photorealistic procedural textures for tiles
 * matching Creanza / Tilesview high-end ceramic, marble, wood, and terrazzo.
 */
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin("anonymous");

/**
 * Creates or loads high-resolution, photorealistic textures for tiles.
 * Supports Cloudinary / Remote image URLs as well as procedural textures.
 */
export function getTileTexture(tileOrId, options = {}) {
    if (!tileOrId) return null;

    let tileId = "";
    let imageUrl = null;
    let tileObj = null;

    if (typeof tileOrId === "string") {
        if (tileOrId.startsWith("http://") || tileOrId.startsWith("https://") || tileOrId.startsWith("/")) {
            imageUrl = tileOrId;
            tileId = tileOrId;
        } else {
            tileId = tileOrId;
        }
    } else if (typeof tileOrId === "object") {
        tileObj = tileOrId;
        tileId = tileOrId.id || tileOrId._id || tileOrId.key || "custom-tile";
        imageUrl = tileOrId.url || tileOrId.image || tileOrId.imageUrl || null;
    }

    const cacheKey = imageUrl ? `url_${imageUrl}` : `${tileId}_${JSON.stringify(options)}`;
    if (textureCache.has(cacheKey)) {
        return textureCache.get(cacheKey);
    }

    // 1. Create an immediate high-resolution procedural canvas texture
    // This guarantees the tile is 100% visible immediately without waiting for network or CORS!
    const canvas = document.createElement("canvas");
    const size = 1024;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    // Determine texture pattern from full metadata (name, category, pattern, key, id)
    const nameStr = String(tileObj?.name || "").toLowerCase();
    const catStr = String(tileObj?.category || "").toLowerCase();
    const patternStr = String(tileObj?.pattern || "").toLowerCase();
    const keyStr = String(tileObj?.key || "").toLowerCase();
    const idStr = String(tileId || "").toLowerCase();
    const searchStr = `${nameStr} ${catStr} ${patternStr} ${keyStr} ${idStr}`;

    if (searchStr.includes("terracotta") || searchStr.includes("cotto") || searchStr.includes("clay") || searchStr.includes("brick")) {
        drawTerracottaTexture(ctx, size);
    } else if (searchStr.includes("wood") || searchStr.includes("oak") || searchStr.includes("parquet") || searchStr.includes("timber")) {
        drawWoodTexture(ctx, size, searchStr);
    } else if (searchStr.includes("black") || searchStr.includes("nero") || searchStr.includes("volmont") || searchStr.includes("dark")) {
        drawHexagonMarbleTexture(ctx, size);
    } else if (searchStr.includes("terrazzo") || searchStr.includes("granite") || searchStr.includes("chip")) {
        drawTerrazzoTexture(ctx, size);
    } else if (searchStr.includes("sand") || searchStr.includes("trasia") || searchStr.includes("beige") || searchStr.includes("travertine") || searchStr.includes("ivory") || searchStr.includes("warm")) {
        drawWarmSandTravertine(ctx, size, searchStr);
    } else if (searchStr.includes("teal") || searchStr.includes("glacier") || searchStr.includes("aqua") || searchStr.includes("subway") || searchStr.includes("tin")) {
        drawGlacierTealTexture(ctx, size);
    } else if (searchStr.includes("fluted") || searchStr.includes("slat")) {
        drawFlutedWoodTexture(ctx, size);
    } else if (searchStr.includes("grey") || searchStr.includes("gray") || searchStr.includes("mindstone") || searchStr.includes("cemento") || searchStr.includes("concrete") || searchStr.includes("relief")) {
        drawMindstoneGreyTexture(ctx, size);
    } else if (searchStr.includes("marble") || searchStr.includes("calacatta") || searchStr.includes("statuario") || searchStr.includes("gold") || searchStr.includes("vein")) {
        drawMarbleTexture(ctx, size, searchStr);
    } else {
        drawClassicCeramic(ctx, size, searchStr, tileObj?.color);
    }

    // Pure edge-to-edge seamless tile texture (no baked borders or grout lines)
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.LinearSRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 16;
    texture.needsUpdate = true;

    // 2. If remote image URL is provided (Cloudinary / Lambda API), layer it on top when loaded
    if (imageUrl) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            try {
                ctx.clearRect(0, 0, size, size);
                ctx.drawImage(img, 0, 0, size, size);
                texture.needsUpdate = true;
            } catch (err) {
                console.warn("Could not draw remote tile image to canvas:", err);
            }
        };
        img.onerror = () => {
            // Remote image unavailable in offline environment; procedural texture remains active
        };
        img.src = imageUrl;
    }

    textureCache.set(cacheKey, texture);
    return texture;
}

/**
 * Photorealistic Calacatta / Statuario Marble with organic branching veins
 */
function drawMarbleTexture(ctx, size, tileId) {
    const isStatuarioBlue = tileId.includes("blue") || tileId.includes("river");

    // 1. Soft Warm/Cool White Crystalline Base
    const baseGrad = ctx.createLinearGradient(0, 0, size, size);
    if (isStatuarioBlue) {
        baseGrad.addColorStop(0, "#f8fafc");
        baseGrad.addColorStop(0.5, "#f1f5f9");
        baseGrad.addColorStop(1, "#e2e8f0");
    } else {
        baseGrad.addColorStop(0, "#ffffff");
        baseGrad.addColorStop(0.4, "#fdfbf7");
        baseGrad.addColorStop(0.8, "#f7f4ed");
        baseGrad.addColorStop(1, "#f1ece1");
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Subtle Micro-crystallite Noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * 6;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    // 3. Broad Smoky Feathered Under-Veins
    ctx.save();
    ctx.globalAlpha = 0.12;
    const veinColor = isStatuarioBlue ? "#475569" : "#a89f91";
    ctx.strokeStyle = veinColor;
    ctx.lineWidth = 36;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.filter = "blur(12px)";

    drawVeinPath(ctx, [
        [0.1 * size, 0.05 * size],
        [0.35 * size, 0.4 * size],
        [0.65 * size, 0.6 * size],
        [0.9 * size, 0.95 * size],
    ]);
    ctx.stroke();

    drawVeinPath(ctx, [
        [0.05 * size, 0.65 * size],
        [0.45 * size, 0.75 * size],
        [0.85 * size, 0.85 * size],
    ]);
    ctx.stroke();
    ctx.restore();

    // 4. Sharp High-Definition Gold / Charcoal Hero Veins
    ctx.save();
    ctx.globalAlpha = 0.65;
    const heroColor = isStatuarioBlue ? "#1e293b" : "#b45309";
    ctx.strokeStyle = heroColor;
    ctx.lineWidth = 3.5;
    ctx.filter = "blur(1px)";

    drawOrganicVein(ctx, 0.12 * size, 0.02 * size, 0.92 * size, 0.98 * size, 6, 45);

    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.5;
    drawOrganicVein(ctx, 0.42 * size, 0.45 * size, 0.15 * size, 0.85 * size, 4, 30);
    drawOrganicVein(ctx, 0.62 * size, 0.65 * size, 0.95 * size, 0.45 * size, 4, 35);
    ctx.restore();

    // 5. Fine Golden Hairline Fissures
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = isStatuarioBlue ? "#0284c7" : "#d97706";
    ctx.lineWidth = 1.2;
    drawOrganicVein(ctx, 0.25 * size, 0.25 * size, 0.75 * size, 0.75 * size, 8, 20);
    ctx.restore();
}

/**
 * Natural Wood Texture (Smoked Oak)
 */
function drawWoodTexture(ctx, size) {
    const baseGrad = ctx.createLinearGradient(0, 0, size, 0);
    baseGrad.addColorStop(0, "#5c2c0e");
    baseGrad.addColorStop(0.25, "#78350f");
    baseGrad.addColorStop(0.5, "#92400e");
    baseGrad.addColorStop(0.75, "#78350f");
    baseGrad.addColorStop(1, "#5c2c0e");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    for (let y = 0; y < size; y += 2) {
        const grainAlpha = 0.05 + 0.12 * Math.sin(y * 0.08 + Math.cos(y * 0.02) * 4);
        ctx.strokeStyle = `rgba(30, 10, 2, ${grainAlpha})`;
        ctx.lineWidth = 1.5 + Math.sin(y * 0.15);
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x < size; x += 40) {
            const wave = Math.sin(x * 0.015 + y * 0.03) * 6;
            ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
    }

    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = "#2b1003";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
        const cy = 200 + i * 320;
        ctx.beginPath();
        ctx.ellipse(size * 0.5, cy, size * 0.45, 120, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Venetian Terrazzo
 */
function drawTerrazzoTexture(ctx, size) {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 16;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);

    const chipColors = ["#ffffff", "#f8fafc", "#1e293b", "#0f172a", "#b45309", "#d97706", "#94a3b8", "#cbd5e1"];
    const numChips = 850;

    for (let i = 0; i < numChips; i++) {
        const cx = Math.random() * size;
        const cy = Math.random() * size;
        const chipSize = 3 + Math.random() * 18;
        const color = chipColors[Math.floor(Math.random() * chipColors.length)];

        ctx.save();
        ctx.fillStyle = color;
        ctx.translate(cx, cy);
        ctx.rotate(Math.random() * Math.PI * 2);

        const sides = 3 + Math.floor(Math.random() * 4);
        ctx.beginPath();
        for (let s = 0; s < sides; s++) {
            const angle = (s / sides) * Math.PI * 2;
            const radius = chipSize * (0.6 + Math.random() * 0.4);
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

/**
 * Nero Marquina Hexagonal Marble
 */
function drawHexagonMarbleTexture(ctx, size) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.5;
    drawOrganicVein(ctx, 0.1 * size, 0.2 * size, 0.9 * size, 0.8 * size, 6, 30);
    drawOrganicVein(ctx, 0.8 * size, 0.1 * size, 0.2 * size, 0.9 * size, 5, 25);
    ctx.restore();

    const hexRadius = 48;
    const hexWidth = Math.sqrt(3) * hexRadius;
    const hexHeight = 2 * hexRadius;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1.5;

    for (let y = -hexRadius; y < size + hexRadius * 2; y += hexHeight * 0.75) {
        const offsetX = Math.floor(y / (hexHeight * 0.75)) % 2 === 0 ? 0 : hexWidth / 2;
        for (let x = -hexWidth; x < size + hexWidth * 2; x += hexWidth) {
            drawHexagon(ctx, x + offsetX, y, hexRadius);
        }
    }
}

/**
 * Natural Fluted Oak Wall Slats
 */
function drawFlutedWoodTexture(ctx, size) {
    const slatWidth = 32;
    for (let x = 0; x < size; x += slatWidth) {
        const slatGrad = ctx.createLinearGradient(x, 0, x + slatWidth, 0);
        slatGrad.addColorStop(0, "#451a03");
        slatGrad.addColorStop(0.2, "#78350f");
        slatGrad.addColorStop(0.5, "#d97706");
        slatGrad.addColorStop(0.85, "#92400e");
        slatGrad.addColorStop(1, "#3c1502");
        ctx.fillStyle = slatGrad;
        ctx.fillRect(x, 0, slatWidth, size);
    }
}

/**
 * Glacier Teal Glossy Ceramic
 */
function drawGlacierTealTexture(ctx, size) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#f0f9ff");
    grad.addColorStop(0.3, "#bae6fd");
    grad.addColorStop(0.7, "#38bdf8");
    grad.addColorStop(1, "#0284c7");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 2;
    drawOrganicVein(ctx, 0.1 * size, 0.1 * size, 0.9 * size, 0.9 * size, 5, 30);
    ctx.restore();
}

/**
 * Mindstone Grey Architectural Matte Tile
 */
function drawMindstoneGreyTexture(ctx, size) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#475569");
    grad.addColorStop(0.5, "#334155");
    grad.addColorStop(1, "#1e293b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 12;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
}

/**
 * Royal Italian Porcelain Silk White
 */
function drawPorcelainTexture(ctx, size) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.5, "#f8fafc");
    grad.addColorStop(1, "#f1f5f9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 4;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
}

function drawVeinPath(ctx, points) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length - 1; i++) {
        const xc = (points[i][0] + points[i + 1][0]) / 2;
        const yc = (points[i][1] + points[i + 1][1]) / 2;
        ctx.quadraticCurveTo(points[i][0], points[i][1], xc, yc);
    }
    ctx.lineTo(points[points.length - 1][0], points[points.length - 1][1]);
}

function drawOrganicVein(ctx, x1, y1, x2, y2, segments, variance) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    let curX = x1;
    let curY = y1;
    for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        const targetX = x1 + (x2 - x1) * t;
        const targetY = y1 + (y2 - y1) * t;
        const perpX = -(y2 - y1) / Math.hypot(x2 - x1, y2 - y1);
        const perpY = (x2 - x1) / Math.hypot(x2 - x1, y2 - y1);
        const offset = (Math.sin(i * 2.3) + (Math.random() - 0.5)) * variance;
        const midX = (curX + targetX) / 2 + perpX * offset;
        const midY = (curY + targetY) / 2 + perpY * offset;
        ctx.quadraticCurveTo(midX, midY, targetX, targetY);
        curX = targetX;
        curY = targetY;
    }
    ctx.stroke();
}

function drawHexagon(ctx, x, y, radius) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const hx = x + radius * Math.cos(angle);
        const hy = y + radius * Math.sin(angle);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
}

/**
 * Warm Sand Travertine / Royal Trasia Sand Stone
 */
function drawWarmSandTravertine(ctx, size) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#d8c7ad");
    grad.addColorStop(0.35, "#cfbc9e");
    grad.addColorStop(0.7, "#c4ae8f");
    grad.addColorStop(1, "#b59d7c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Travertine sedimentary layering
    ctx.save();
    for (let y = 0; y < size; y += 4) {
        const layerAlpha = 0.08 + 0.08 * Math.sin(y * 0.05 + Math.cos(y * 0.01) * 3);
        ctx.strokeStyle = `rgba(120, 95, 65, ${layerAlpha})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x < size; x += 30) {
            const wobble = Math.sin(x * 0.02 + y * 0.04) * 4;
            ctx.lineTo(x, y + wobble);
        }
        ctx.stroke();
    }

    // Natural mineral fissures & subtle pore pits
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = "#8c6b45";
    ctx.lineWidth = 1.8;
    drawOrganicVein(ctx, 0.05 * size, 0.3 * size, 0.95 * size, 0.35 * size, 5, 18);
    drawOrganicVein(ctx, 0.1 * size, 0.7 * size, 0.9 * size, 0.75 * size, 6, 22);

    // Fine micro-granules
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 14;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
    ctx.restore();
}

/**
 * Classic Architectural Ceramic Tile with distinct surface tone & texture
 */
function drawClassicCeramic(ctx, size, searchStr, preferredColor) {
    const baseColor = preferredColor || (searchStr.includes("beige") ? "#e5ded4" : "#e2e8f0");
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(0.5, "#d5cdc2");
    grad.addColorStop(1, "#c8bfb2");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Tactile surface texture & noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 10;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle cross-hatch ceramic brush texture
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    for (let x = 0; x < size; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 20, size);
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Photorealistic Tuscan Terracotta / Cotto Matte Clay Tile
 */
function drawTerracottaTexture(ctx, size) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#cb673f");
    grad.addColorStop(0.5, "#d6744b");
    grad.addColorStop(1, "#c45f35");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Natural clay micro-texture & porous variation
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 16;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n * 0.8));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n * 0.6));
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle natural kiln wash tone variation
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#8d3618";
    ctx.beginPath();
    ctx.arc(size * 0.35, size * 0.35, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

const previewDataUrlCache = new Map();

/**
 * Returns a high-res preview image URL or data URL for any given tile.
 * Guarantees a visual texture thumbnail (via tile.url or generated canvas preview).
 */
export function getTileThumbnailUrl(tile) {
    if (!tile) return null;
    const url = tile.url || tile.image || tile.imageUrl;
    if (url && (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/") || url.startsWith("data:"))) {
        return url;
    }
    const id = tile.id || tile._id || tile.key || "tile";
    if (previewDataUrlCache.has(id)) {
        return previewDataUrlCache.get(id);
    }

    try {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext("2d");

        const nameStr = String(tile.name || "").toLowerCase();
        const catStr = String(tile.category || "").toLowerCase();
        const patternStr = String(tile.pattern || "").toLowerCase();
        const keyStr = String(tile.key || "").toLowerCase();
        const idStr = String(id).toLowerCase();
        const searchStr = `${nameStr} ${catStr} ${patternStr} ${keyStr} ${idStr}`;

        if (searchStr.includes("terracotta") || searchStr.includes("cotto") || searchStr.includes("clay") || searchStr.includes("brick")) {
            drawTerracottaTexture(ctx, 160);
        } else if (searchStr.includes("wood") || searchStr.includes("oak") || searchStr.includes("parquet") || searchStr.includes("timber")) {
            drawWoodTexture(ctx, 160, searchStr);
        } else if (searchStr.includes("black") || searchStr.includes("nero") || searchStr.includes("volmont") || searchStr.includes("dark")) {
            drawHexagonMarbleTexture(ctx, 160);
        } else if (searchStr.includes("terrazzo") || searchStr.includes("granite") || searchStr.includes("chip")) {
            drawTerrazzoTexture(ctx, 160);
        } else if (searchStr.includes("sand") || searchStr.includes("trasia") || searchStr.includes("beige") || searchStr.includes("travertine") || searchStr.includes("ivory") || searchStr.includes("warm")) {
            drawWarmSandTravertine(ctx, 160);
        } else if (searchStr.includes("teal") || searchStr.includes("glacier") || searchStr.includes("aqua") || searchStr.includes("subway") || searchStr.includes("tin")) {
            drawGlacierTealTexture(ctx, 160);
        } else if (searchStr.includes("fluted") || searchStr.includes("slat")) {
            drawFlutedWoodTexture(ctx, 160);
        } else if (searchStr.includes("grey") || searchStr.includes("gray") || searchStr.includes("mindstone") || searchStr.includes("cemento") || searchStr.includes("concrete") || searchStr.includes("relief")) {
            drawMindstoneGreyTexture(ctx, 160);
        } else if (searchStr.includes("marble") || searchStr.includes("calacatta") || searchStr.includes("statuario") || searchStr.includes("gold") || searchStr.includes("vein")) {
            drawMarbleTexture(ctx, 160, searchStr);
        } else {
            drawClassicCeramic(ctx, 160, searchStr, tile.color);
        }

        // Border bevel on preview thumbnail
        ctx.save();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, 158, 158);
        ctx.restore();

        const dataUrl = canvas.toDataURL("image/png");
        previewDataUrlCache.set(id, dataUrl);
        return dataUrl;
    } catch (e) {
        return null;
    }
}
