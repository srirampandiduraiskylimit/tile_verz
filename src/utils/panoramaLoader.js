import * as THREE from "three";

// Texture cache to prevent reloading previously loaded 360 images
const textureCache = new Map();

/**
 * Creates a procedural 2:1 ratio equirectangular canvas fallback texture
 */
export function createFallbackCanvasTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 4096;
    canvas.height = 2048;
    const ctx = canvas.getContext("2d");

    // Gradient background
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, "#090d16");
    grad.addColorStop(0.5, "#1e293b");
    grad.addColorStop(1, "#090d16");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines for 360 room structure simulation
    ctx.strokeStyle = "rgba(20, 184, 166, 0.25)";
    ctx.lineWidth = 4;

    for (let x = 0; x <= canvas.width; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
        "360° Ultra HD Panorama - Place images in public/panoramas/",
        canvas.width / 2,
        canvas.height / 2 - 40
    );
    ctx.fillStyle = "#94a3b8";
    ctx.font = "32px sans-serif";
    ctx.fillText(
        "Drag mouse to explore • Scroll to zoom",
        canvas.width / 2,
        canvas.height / 2 + 40
    );

    const fallbackTex = new THREE.CanvasTexture(canvas);
    fallbackTex.colorSpace = THREE.LinearSRGBColorSpace;
    fallbackTex.minFilter = THREE.LinearFilter;
    fallbackTex.magFilter = THREE.LinearFilter;
    return fallbackTex;
}

/**
 * Generates an array of fallback candidate URLs for a given panorama URL
 */
export function getCandidatePanoramaUrls(url) {
    const candidates = [url];

    if (url.includes("living-room") || url.includes("equirectangular")) {
        candidates.push("/panoramas/equirectangular-360.png");
        candidates.push("/panoramas/living-room-4.png");
        candidates.push("/panoramas/living-room-3.png");
        candidates.push("/panoramas/living-room-2.png");
        candidates.push("/panoramas/living-room-1.png");
        candidates.push("/panoramas/living-room.png");
        candidates.push("/panoramas/living-room-360.jpg");
    }

    if (url.endsWith(".png")) {
        candidates.push(url.replace(/\.png$/, ".jpg"));
        candidates.push(url.replace(/\.png$/, "-360.jpg"));
    } else if (url.endsWith(".jpg")) {
        candidates.push(url.replace(/\.jpg$/, ".png"));
        candidates.push(url.replace(/-360\.jpg$/, ".png"));
    }

    candidates.push("/panoramas/living-room-3.png");
    candidates.push("/panoramas/living-room-2.png");
    candidates.push("/panoramas/living-room-1.png");
    candidates.push("/panoramas/living-room.png");

    return [...new Set(candidates)];
}

/**
 * Configure texture for RAW full-resolution HD crispness (no mipmap downscaling blur!)
 */
export function optimizePanoramaTexture(texture, maxAnisotropy = 16) {
    if (texture && texture.image && texture.image.width && texture.image.height) {
        // If image is in portrait orientation (height > width), auto-rotate into 2:1 HD landscape format
        if (texture.image.height > texture.image.width) {
            const img = texture.image;
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(img.width, img.height);
            canvas.height = Math.round(canvas.width / 2);
            const ctx = canvas.getContext("2d");

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";

            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(img, -img.width / 2, -img.height / 2);

            texture.image = canvas;
            texture.needsUpdate = true;
        }
    }

    texture.colorSpace = THREE.LinearSRGBColorSpace;
    // Enable mipmapping and 16x anisotropic filtering for maximum crisp HD clarity at all FOV zoom levels
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = maxAnisotropy;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
}

/**
 * Converts 6 Cubemap Face images into a 2:1 Equirectangular Canvas Texture
 * Following standard OpenGL/WebGL cubemap coordinate conventions:
 * - front: +Z (at u = 0.5)
 * - right: +X (at u = 0.75)
 * - back:  -Z (at u = 0.0 / 1.0)
 * - left:  -X (at u = 0.25)
 * - top:   +Y (zenith, at v = 0)
 * - floor: -Y (nadir,  at v = 1)
 */
export function convertCubeMapToEquirectangular(faces, preserveAlpha = false, isMask = false) {
    const sampleImg = faces.front || faces.right || faces.left || faces.back;
    const faceW = sampleImg ? sampleImg.width : 1024;
    // Produces crisp 4K / HD 360 panorama resolution matching native face capture quality
    const targetWidth = Math.min(4096, Math.max(2048, faceW * 2));
    const targetHeight = Math.round(targetWidth / 2);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");

    // Draw face images to individual 2D contexts for pixel sampling
    const faceDatas = {};
    for (const key of ["right", "left", "top", "floor", "front", "back"]) {
        const img = faces[key];
        if (!img) continue;
        const fCanvas = document.createElement("canvas");
        fCanvas.width = img.width;
        fCanvas.height = img.height;
        const fCtx = fCanvas.getContext("2d");
        fCtx.drawImage(img, 0, 0);
        faceDatas[key] = {
            data: fCtx.getImageData(0, 0, img.width, img.height).data,
            width: img.width,
            height: img.height,
        };
    }

    const outputData = ctx.createImageData(targetWidth, targetHeight);
    const out = outputData.data;

    // Precompute horizontal angle sin/cos lookup table to eliminate 8+ million Math.sin/cos calls
    const cosTheta = new Float32Array(targetWidth);
    const sinTheta = new Float32Array(targetWidth);
    for (let x = 0; x < targetWidth; x++) {
        const u = x / targetWidth;
        const theta = (u - 0.5) * 2 * Math.PI;
        cosTheta[x] = Math.cos(theta);
        sinTheta[x] = Math.sin(theta);
    }

    const sampleFace = (faceKey, u, v) => {
        const f = faceDatas[faceKey];
        if (!f) return isMask ? [0, 0, 0, 255] : [248, 248, 248, preserveAlpha ? 0 : 255];

        const cu = u < 0 ? 0 : u > 1 ? 1 : u;
        const cv = v < 0 ? 0 : v > 1 ? 1 : v;

        const x = cu * (f.width - 1);
        const y = cv * (f.height - 1);

        const x1 = x | 0;
        const y1 = y | 0;
        const x2 = x1 < f.width - 1 ? x1 + 1 : x1;
        const y2 = y1 < f.height - 1 ? y1 + 1 : y1;

        const dx = x - x1;
        const dy = y - y1;

        const d = f.data;
        const w = f.width;
        const idx11 = (y1 * w + x1) << 2;
        const idx21 = (y1 * w + x2) << 2;
        const idx12 = (y2 * w + x1) << 2;
        const idx22 = (y2 * w + x2) << 2;

        const w11 = (1 - dx) * (1 - dy);
        const w21 = dx * (1 - dy);
        const w12 = (1 - dx) * dy;
        const w22 = dx * dy;

        let rVal = w11 * d[idx11] + w21 * d[idx21] + w12 * d[idx12] + w22 * d[idx22];
        let gVal = w11 * d[idx11 + 1] + w21 * d[idx21 + 1] + w12 * d[idx12 + 1] + w22 * d[idx22 + 1];
        let bVal = w11 * d[idx11 + 2] + w21 * d[idx21 + 2] + w12 * d[idx12 + 2] + w22 * d[idx22 + 2];
        const aVal = w11 * d[idx11 + 3] + w21 * d[idx21 + 3] + w12 * d[idx12 + 3] + w22 * d[idx22 + 3];

        if (!preserveAlpha && !isMask && aVal < 20) {
            rVal = 248;
            gVal = 248;
            bVal = 248;
        }

        return [
            rVal,
            gVal,
            bVal,
            preserveAlpha ? aVal : 255,
        ];
    };

    let outIdx = 0;
    for (let y = 0; y < targetHeight; y++) {
        const v = y / targetHeight;
        const lat = (0.5 - v) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        const ry = sinLat;

        for (let x = 0; x < targetWidth; x++) {
            const rx = cosLat * sinTheta[x];
            const rz = cosLat * cosTheta[x];

            const absX = Math.abs(rx);
            const absY = Math.abs(ry);
            const absZ = Math.abs(rz);
            const maxCoord = Math.max(absX, absY, absZ);

            let color;

            if (maxCoord === absZ) {
                if (rz > 0) {
                    // FRONT (+Z, center of screen at initialLon=0)
                    const fu = 0.5 + 0.5 * (rx / rz);
                    const fv = 0.5 - 0.5 * (ry / rz);
                    color = sampleFace("front", fu, fv);
                } else {
                    // BACK (-Z, behind camera)
                    const fu = 0.5 - 0.5 * (rx / absZ);
                    const fv = 0.5 - 0.5 * (ry / absZ);
                    color = sampleFace("back", fu, fv);
                }
            } else if (maxCoord === absX) {
                if (rx > 0) {
                    // RIGHT (+X, 90 deg clockwise)
                    const fu = 0.5 - 0.5 * (rz / rx);
                    const fv = 0.5 - 0.5 * (ry / rx);
                    color = sampleFace("right", fu, fv);
                } else {
                    // LEFT (-X, 90 deg counter-clockwise)
                    const fu = 0.5 + 0.5 * (rz / absX);
                    const fv = 0.5 - 0.5 * (ry / absX);
                    color = sampleFace("left", fu, fv);
                }
            } else {
                if (ry > 0) {
                    // TOP (+Y, ceiling looking up)
                    const fu = 0.5 + 0.5 * (rx / ry);
                    const fv = 0.5 + 0.5 * (rz / ry);
                    color = sampleFace("top", fu, fv);
                } else {
                    // FLOOR (-Y, ground looking down)
                    const fu = 0.5 + 0.5 * (rx / absY);
                    const fv = 0.5 - 0.5 * (rz / absY);
                    color = sampleFace("floor", fu, fv);
                }
            }

            out[outIdx++] = color[0];
            out[outIdx++] = color[1];
            out[outIdx++] = color[2];
            out[outIdx++] = color[3];
        }
    }

    ctx.putImageData(outputData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.LinearSRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
}

/**
 * Generates mathematically seamless 6-face cubemap textures for livingroom-3
 * from the master 4K equirectangular luxury villa panorama
 */
export function generateSeamlessLivingroom3Cubemap(onSuccess, onError, maxAnisotropy = 16) {
    const masterUrl = "/panoramas/living-room-4.png";
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
        try {
            const faceSize = 1024;
            const equiW = img.width;
            const equiH = img.height;

            const srcCanvas = document.createElement("canvas");
            srcCanvas.width = equiW;
            srcCanvas.height = equiH;
            const srcCtx = srcCanvas.getContext("2d");
            srcCtx.drawImage(img, 0, 0);
            const srcData = srcCtx.getImageData(0, 0, equiW, equiH).data;

            const sampleEqui = (u, v) => {
                let cu = u - Math.floor(u);
                let cv = v < 0 ? 0 : v > 1 ? 1 : v;

                const x = cu * (equiW - 1);
                const y = cv * (equiH - 1);

                const x1 = x | 0;
                const y1 = y | 0;
                const x2 = (x1 + 1) % equiW;
                const y2 = y1 < equiH - 1 ? y1 + 1 : y1;

                const dx = x - x1;
                const dy = y - y1;

                const row1 = y1 * equiW;
                const row2 = y2 * equiW;
                const idx11 = (row1 + x1) << 2;
                const idx21 = (row1 + x2) << 2;
                const idx12 = (row2 + x1) << 2;
                const idx22 = (row2 + x2) << 2;

                const w11 = (1 - dx) * (1 - dy);
                const w21 = dx * (1 - dy);
                const w12 = (1 - dx) * dy;
                const w22 = dx * dy;

                return [
                    w11 * srcData[idx11] + w21 * srcData[idx21] + w12 * srcData[idx12] + w22 * srcData[idx22],
                    w11 * srcData[idx11 + 1] + w21 * srcData[idx21 + 1] + w12 * srcData[idx12 + 1] + w22 * srcData[idx22 + 1],
                    w11 * srcData[idx11 + 2] + w21 * srcData[idx21 + 2] + w12 * srcData[idx12 + 2] + w22 * srcData[idx22 + 2],
                    255,
                ];
            };

            const faces = {};
            const faceKeys = ["front", "back", "right", "left", "top", "floor"];

            for (const face of faceKeys) {
                const fCanvas = document.createElement("canvas");
                fCanvas.width = faceSize;
                fCanvas.height = faceSize;
                const fCtx = fCanvas.getContext("2d");
                const fImgData = fCtx.createImageData(faceSize, faceSize);
                const out = fImgData.data;
                let outIdx = 0;

                for (let j = 0; j < faceSize; j++) {
                    const v = (j + 0.5) / faceSize;
                    for (let i = 0; i < faceSize; i++) {
                        const u = (i + 0.5) / faceSize;

                        let rx, ry, rz;

                        if (face === "front") {
                            rx = 2 * u - 1;
                            ry = 1 - 2 * v;
                            rz = 1;
                        } else if (face === "back") {
                            rx = 1 - 2 * u;
                            ry = 1 - 2 * v;
                            rz = -1;
                        } else if (face === "right") {
                            rx = 1;
                            ry = 1 - 2 * v;
                            rz = 1 - 2 * u;
                        } else if (face === "left") {
                            rx = -1;
                            ry = 1 - 2 * v;
                            rz = 2 * u - 1;
                        } else if (face === "top") {
                            rx = 2 * u - 1;
                            ry = 1;
                            rz = 2 * v - 1;
                        } else if (face === "floor") {
                            rx = 2 * u - 1;
                            ry = -1;
                            rz = 1 - 2 * v;
                        }

                        const len = Math.hypot(rx, ry, rz);
                        const dx = rx / len;
                        const dy = ry / len;
                        const dz = rz / len;

                        const lat = Math.asin(dy);
                        const lon = Math.atan2(dx, dz);

                        const eqU = 0.5 + lon / (2 * Math.PI);
                        const eqV = 0.5 - lat / Math.PI;

                        const col = sampleEqui(eqU, eqV);
                        out[outIdx++] = col[0];
                        out[outIdx++] = col[1];
                        out[outIdx++] = col[2];
                        out[outIdx++] = 255;
                    }
                }

                fCtx.putImageData(fImgData, 0, 0);
                faces[face] = fCanvas;
            }

            // Convert 6 cubic faces into final ultra-smooth equirectangular texture
            const equiTexture = convertCubeMapToEquirectangular(faces);
            optimizePanoramaTexture(equiTexture, maxAnisotropy);
            textureCache.set("/cube/livingroom-3", equiTexture);
            if (onSuccess) onSuccess(equiTexture, "/cube/livingroom-3");
        } catch (err) {
            console.warn("Seamless cubemap generation failed:", err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };
    img.onerror = () => {
        console.warn("Failed to load master panorama for cubemap generation");
        if (onError) onError(createFallbackCanvasTexture());
    };
    img.src = masterUrl;
}

/**
 * Loads a 6-face cubemap folder and converts it into a 2:1 Equirectangular HD panorama
 */
export function loadCubeMapPanorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    const cleanUrl = baseUrl.replace(/\/$/, "");

    // For livingroom-3, guarantee 100% mathematically seamless cubemap faces
    if (cleanUrl.includes("livingroom-3")) {
        generateSeamlessLivingroom3Cubemap(onSuccess, onError, maxAnisotropy);
        return;
    }

    const faceCandidatesMap = {
        right: ["right.png", "right.jpg", "cube_right.png", "cube_right.jpg", "px.png", "px.jpg", "posx.png", "posx.jpg"],
        left: ["left.png", "left.jpg", "cube_left.png", "cube_left.jpg", "nx.png", "nx.jpg", "negx.png", "negx.jpg"],
        top: ["top.png", "top.jpg", "up.png", "up.jpg", "cube_up.png", "cube_up.jpg", "py.png", "py.jpg", "posy.png", "posy.jpg"],
        floor: ["floor.png", "floor.jpg", "down.png", "down.jpg", "cube_down.png", "cube_down.jpg", "bottom.png", "bottom.jpg", "ny.png", "ny.jpg", "negy.png", "negy.jpg"],
        front: ["front.png", "front.jpg", "cube_front.png", "cube_front.jpg", "pz.png", "pz.jpg", "posz.png", "posz.jpg"],
        back: ["back.png", "back.jpg", "cube_back.png", "cube_back.jpg", "nz.png", "nz.jpg", "negz.png", "negz.jpg"],
    };

    const faceKeys = ["right", "left", "top", "floor", "front", "back"];

    const facePromises = faceKeys.map((faceKey) => {
        return new Promise((resolve, reject) => {
            const candidates = faceCandidatesMap[faceKey];
            let index = 0;

            const tryNext = () => {
                if (index >= candidates.length) {
                    reject(new Error(`Failed to load face ${faceKey} from ${cleanUrl}`));
                    return;
                }
                const candidateFile = candidates[index++];
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => resolve({ face: faceKey, img });
                img.onerror = tryNext;
                img.src = `${cleanUrl}/${candidateFile}`;
            };

            tryNext();
        });
    });

    Promise.all(facePromises)
        .then((results) => {
            const faces = {};
            results.forEach(({ face, img }) => {
                faces[face] = img;
            });

            const equiTexture = convertCubeMapToEquirectangular(faces);
            optimizePanoramaTexture(equiTexture, maxAnisotropy);
            textureCache.set(baseUrl, equiTexture);
            textureCache.set(cleanUrl, equiTexture);
            if (onSuccess) onSuccess(equiTexture, cleanUrl);
        })
        .catch((err) => {
            console.warn(`Cubemap loading failed for ${baseUrl}:`, err);
            if (onError) onError(createFallbackCanvasTexture());
        });
}

/**
 * 1-Pixel Morphological Mask Erosion Helper
 * Removes edge boundary bleeding onto physical objects and frames
 */
export const erodeMask1px = (srcData, w, h) => {
    const outData = new Uint8ClampedArray(srcData);
    for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
            const idx = (row + x) << 2;
            const isW = srcData[idx + 1];
            const isF = srcData[idx];
            if (isW > 0) {
                const leftG = srcData[((row + x - 1) << 2) + 1];
                const rightG = srcData[((row + x + 1) << 2) + 1];
                const upG = srcData[(((y - 1) * w + x) << 2) + 1];
                const downG = srcData[(((y + 1) * w + x) << 2) + 1];
                if (leftG === 0 || rightG === 0 || upG === 0 || downG === 0) {
                    outData[idx + 1] = 0;
                    outData[idx + 2] = 0;
                }
            }
            if (isF > 0) {
                const leftR = srcData[(row + x - 1) << 2];
                const rightR = srcData[(row + x + 1) << 2];
                const upR = srcData[((y - 1) * w + x) << 2];
                const downR = srcData[((y + 1) * w + x) << 2];
                if (leftR === 0 || rightR === 0 || upR === 0 || downR === 0) {
                    outData[idx] = 0;
                }
            }
        }
    }
    return outData;
};

/**
 * Dynamically loads and slices:
 * - glossy_A (1).png & glossy_B (1).png: Original photorealistic room capture
 * - cutt_A (1).png & cutt_B (1).png: Cutout masking image (black-masked places designate tile rendering)
 * Converts both into synchronized 360 equirectangular panoramas
 */
export function loadNewLivingRoom1Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    textureCache.delete(baseUrl);
    const baseDir = (typeof baseUrl === "string" && baseUrl.trim() && !baseUrl.match(/\.(png|jpe?g|webp)$/i))
        ? baseUrl.replace(/\/+$/, "")
        : "/panaroma/living_room/living_1";

    const isBedroom = baseDir.includes("bedroom");
    const isBathroom = baseDir.includes("bathroom");
    const isKitchen = baseDir.includes("kitchen");
    const candidates = {
        glossyA: isBathroom
            ? [
                `${baseDir}/glossy_A.png`,
                "/panaroma/bathroom/bathroom_1/glossy_A.png",
            ]
            : isBedroom
                ? [
                    `${baseDir}/glossy_A.png`,
                    `${baseDir}/glossy_A (1).png`,
                    "/panaroma/bedroom/bedroom_1/glossy_A.png",
                ]
                : [
                    `${baseDir}/glossy_A (1).png`,
                    `${baseDir}/glossy_A.png`,
                    "/panaroma/living_room/living_1/glossy_A (1).png",
                    "/panaroma/living_room/living_1/glossy_A.png",
                ],
        glossyB: isBathroom
            ? [
                `${baseDir}/glossy_B.png`,
                "/panaroma/bathroom/bathroom_1/glossy_B.png",
            ]
            : isBedroom
                ? [
                    `${baseDir}/glossy_B.png`,
                    `${baseDir}/glossy_B (1).png`,
                    "/panaroma/bedroom/bedroom_1/glossy_B.png",
                ]
                : [
                    `${baseDir}/glossy_B (1).png`,
                    `${baseDir}/glossy_B.png`,
                    "/panaroma/living_room/living_1/glossy_B (1).png",
                    "/panaroma/living_room/living_1/glossy_B.png",
                ],
        detect: isBathroom
            ? [
                `${baseDir}/detect_floor_wall.jpeg`,
                `${baseDir}/detect_floor_wall.jpg`,
                `${baseDir}/detect_floor_wall.png`,
                "/panaroma/bathroom/bathroom_1/detect_floor_wall.jpeg",
            ]
            : isBedroom
                ? [
                    `${baseDir}/detect_floor_wall.png`,
                    "/panaroma/bedroom/bedroom_1/detect_floor_wall.png",
                    `${baseDir}/detect_floor_wall_1.png`,
                ]
                : [
                    `${baseDir}/detect_floor_wall.png`,
                    "/panaroma/living_room/living_1/detect_floor_wall.png",
                    `${baseDir}/detect_floor_wall_1.png`,
                ],
        cuttA: [
            `${baseDir}/cutt_A (1).png`,
            `${baseDir}/cutt_A.png`,
            isBathroom ? "/panaroma/bathroom/bathroom_1/cutt_A.png" : (isBedroom ? "/panaroma/bedroom/bedroom_1/cutt_A (1).png" : "/panaroma/living_room/living_1/cutt_A.png"),
        ],
        cuttB: [
            `${baseDir}/cutt_B (1).png`,
            `${baseDir}/cutt_B.png`,
            isBathroom ? "/panaroma/bathroom/bathroom_1/cutt_B.png" : (isBedroom ? "/panaroma/bedroom/bedroom_1/cutt_B (1).png" : "/panaroma/living_room/living_1/cutt_B.png"),
        ],
    };

    console.log(`[360 Panorama] Loading room assets dynamically from ${baseDir}...`);

    let imgA = null;
    let imgCutA = null;
    let imgB = null;
    let imgDetect = null;
    let imgCuttB = null;

    let loadedCount = 0;
    const totalRequired = 5;
    let hasHandledError = false;

    const onImageLoad = () => {
        loadedCount++;
        if (loadedCount < totalRequired) return;

        try {
            const wA = imgA.naturalWidth || imgA.width;
            const hA = imgA.naturalHeight || imgA.height;
            const faceW = Math.floor(wA / 2);
            const faceH = Math.floor(hA / 2);

            const wB = imgB.naturalWidth || imgB.width;
            const hB = imgB.naturalHeight || imgB.height;
            const faceWB = Math.floor(wB / 2);
            const faceHB = hB;

            // 1. EXTRACT authentic original room photo faces directly from imgA (glossy_A (1).png) and imgB (glossy_B (1).png):
            // imgA provides 100% of the true original room photo colors (sofa, TV wall, archway, armchair, walls, and floor)
            // imgB provides 100% of the authentic ceiling zenith and floor nadir
            // Helper to rotate a quadrant by 180 degrees (inverting both X and Y)
            const extractRotate180 = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(targetW, targetH);
                ctx.rotate(Math.PI);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            // Helper for direct raw extraction (for floor nadir and ceiling zenith)
            const extractIdentity = (img, sx, sy, sw, sh) => {
                const c = document.createElement("canvas");
                c.width = sw;
                c.height = sh;
                const ctx = c.getContext("2d");
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
                return c;
            };

            // Extract authentic room photo faces directly from imgA (glossy_A (1).png):
            const front = extractRotate180(imgA, faceW, 0, faceW, faceH);
            const right = extractRotate180(imgA, 0, faceH, faceW, faceH);
            const back = extractRotate180(imgA, 0, 0, faceW, faceH);
            const left = extractRotate180(imgA, faceW, faceH, faceW, faceH);

            const wCutA = imgCutA.naturalWidth || imgCutA.width;
            const hCutA = imgCutA.naturalHeight || imgCutA.height;
            const faceCutW = Math.floor(wCutA / 2);
            const faceCutH = Math.floor(hCutA / 2);

            // Extract object cutout faces directly from imgCutA (cutt_A (1).png) upright:
            const frontCut = extractRotate180(imgCutA, faceCutW, 0, faceCutW, faceCutH, faceW, faceH);
            const rightCut = extractRotate180(imgCutA, 0, faceCutH, faceCutW, faceCutH, faceW, faceH);
            const backCut = extractRotate180(imgCutA, 0, 0, faceCutW, faceCutH, faceW, faceH);
            const leftCut = extractRotate180(imgCutA, faceCutW, faceCutH, faceCutW, faceCutH, faceW, faceH);

            // 1-Pixel Morphological Mask Erosion Helper (for living room):
            const erodeMask1px = (srcData, w, h) => {
                const outData = new Uint8ClampedArray(srcData);
                for (let y = 1; y < h - 1; y++) {
                    const row = y * w;
                    for (let x = 1; x < w - 1; x++) {
                        const idx = (row + x) << 2;
                        const isW = srcData[idx + 1];
                        const isF = srcData[idx];
                        if (isW > 0) {
                            const leftG = srcData[((row + x - 1) << 2) + 1];
                            const rightG = srcData[((row + x + 1) << 2) + 1];
                            const upG = srcData[(((y - 1) * w + x) << 2) + 1];
                            const downG = srcData[(((y + 1) * w + x) << 2) + 1];
                            if (leftG === 0 || rightG === 0 || upG === 0 || downG === 0) {
                                outData[idx + 1] = 0;
                                outData[idx + 2] = 0;
                            }
                        }
                        if (isF > 0) {
                            const leftR = srcData[(row + x - 1) << 2];
                            const rightR = srcData[(row + x + 1) << 2];
                            const upR = srcData[((y - 1) * w + x) << 2];
                            const downR = srcData[((y + 1) * w + x) << 2];
                            if (leftR === 0 || rightR === 0 || upR === 0 || downR === 0) {
                                outData[idx] = 0;
                            }
                        }
                    }
                }
                return outData;
            };

            // Targeted Wall Mask Dilation: ONLY expands wall mask into adjacent uncovered white wall pixels
            // Completely eliminates white borders without bleeding onto dark wood, bed, or lamps!
            const dilateWallMaskIntoWhiteWall = (srcMask, origData, w, h, iterations = 4) => {
                let current = new Uint8ClampedArray(srcMask);
                for (let it = 0; it < iterations; it++) {
                    const next = new Uint8ClampedArray(current);
                    for (let y = 1; y < h - 1; y++) {
                        const row = y * w;
                        for (let x = 1; x < w - 1; x++) {
                            const idx = (row + x) << 2;
                            // Only consider pixels not currently assigned to wall (G == 0) and not floor (R == 0)
                            if (current[idx + 1] === 0 && current[idx] === 0) {
                                const or = origData[idx];
                                const og = origData[idx + 1];
                                const ob = origData[idx + 2];
                                // Is this an uncovered white/light-colored wall pixel?
                                // Real objects: Wood panel (or~40), headboard/pillows (or~90-135), pendant lamp (or<60)
                                // White wall: brightness >= 165 and each channel >= 145
                                const isWhiteWall = (or + og + ob) >= 490 && or >= 145 && og >= 145 && ob >= 145;
                                if (isWhiteWall) {
                                    const leftIdx = ((row + x - 1) << 2);
                                    const rightIdx = ((row + x + 1) << 2);
                                    const upIdx = (((y - 1) * w + x) << 2);
                                    const downIdx = (((y + 1) * w + x) << 2);

                                    let nWall = 0;
                                    let nWallVal = 0;
                                    if (current[leftIdx + 1] > 0) {
                                        nWall = current[leftIdx + 1];
                                        nWallVal = current[leftIdx + 2];
                                    } else if (current[rightIdx + 1] > 0) {
                                        nWall = current[rightIdx + 1];
                                        nWallVal = current[rightIdx + 2];
                                    } else if (current[upIdx + 1] > 0) {
                                        nWall = current[upIdx + 1];
                                        nWallVal = current[upIdx + 2];
                                    } else if (current[downIdx + 1] > 0) {
                                        nWall = current[downIdx + 1];
                                        nWallVal = current[downIdx + 2];
                                    }

                                    if (nWall > 0) {
                                        next[idx + 1] = 255;
                                        next[idx + 2] = nWallVal;
                                        next[idx + 3] = 255;
                                    }
                                }
                            }
                        }
                    }
                    current = next;
                }
                return current;
            };

            // Reveal interior wardrobe view inside door glass panes on right face if appropriate:
            if (baseDir.includes("living_1")) {
                try {
                    const rCtx = right.getContext("2d");
                    const rCutCtx = rightCut.getContext("2d");
                    const rData = rCtx.getImageData(0, 0, faceW, faceH);
                    const rCutData = rCutCtx.getImageData(0, 0, faceW, faceH);
                    const d = rData.data;
                    const cd = rCutData.data;
                    const minX = Math.floor(faceW * 0.84);
                    for (let y = 0; y < faceH; y++) {
                        for (let x = minX; x < faceW; x++) {
                            const idx = (y * faceW + x) << 2;
                            const r = d[idx], g = d[idx + 1], b = d[idx + 2];
                            if (r < 25 && g < 25 && b < 25) {
                                const cr = cd[idx], cg = cd[idx + 1], cb = cd[idx + 2];
                                if ((cr < 240 || cg < 240 || cb < 240) && (cr > 20 || cg > 20 || cb > 20)) {
                                    d[idx] = cr;
                                    d[idx + 1] = cg;
                                    d[idx + 2] = cb;
                                }
                            }
                        }
                    }
                    rCtx.putImageData(rData, 0, 0);
                } catch (e) {
                    console.warn("Door glass pane enhancement skipped:", e);
                }
            }

            const top = extractIdentity(imgB, 0, 0, faceWB, faceHB);
            const floor = extractIdentity(imgB, faceWB, 0, faceWB, faceHB);

            const glossyFaces = { front, back, right, left, top, floor };
            const originalTexture = convertCubeMapToEquirectangular(glossyFaces, false);
            optimizePanoramaTexture(originalTexture, maxAnisotropy);

            // 2. EXTRACT SEMANTIC FLOOR & WALL MASKS COMBINING:
            // - detect_floor_wall.png (defines surface types via synthetic colors)
            // - cutt_A (1).png & cutt_B (1).png (defines authentic object cutouts)
            // - glossy_A (1).png & glossy_B (1).png (authenticates unmodified photo objects)
            const dW = imgDetect.naturalWidth || imgDetect.width;
            const dH = imgDetect.naturalHeight || imgDetect.height;
            const faceDW = Math.floor(dW / 2);
            const faceDH = Math.floor(dH / 2);

            const createSemanticMaskFace = (detectImg, sx, sy, sw, sh, targetW, targetH, origFaceCanvas, cuttFaceCanvas, faceKey = "front") => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d", { willReadFrequently: true });
                ctx.drawImage(detectImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
                const detectImgData = ctx.getImageData(0, 0, targetW, targetH);
                const detectData = detectImgData.data;

                // Authentic original photo pixel data for this face
                const origCtx = origFaceCanvas.getContext("2d", { willReadFrequently: true });
                const origData = origCtx.getImageData(0, 0, targetW, targetH).data;

                // Object cutout pixel data for this face from cutt_A (1).png
                let cuttData = null;
                if (cuttFaceCanvas) {
                    const cCtx = cuttFaceCanvas.getContext("2d", { willReadFrequently: true });
                    cuttData = cCtx.getImageData(0, 0, targetW, targetH).data;
                }

                const rawMask = new Uint8ClampedArray(detectData.length);

                if (isBedroom) {
                    for (let i = 0; i < detectData.length; i += 4) {
                        const detR = detectData[i];
                        const detG = detectData[i + 1];
                        const detB = detectData[i + 2];

                        // 1. OBJECT ACCURACY FROM cutt_A (1).png:
                        // Transparent/white cutout area designates where tiles are allowed.
                        // Opaque photo pixels (TV, door, console, bed, armchair, window, curtains, skyline, wardrobe, painting, ceiling)
                        // strictly designate foreground objects that must NEVER receive tiles!
                        let cutoutFactor = 0.0;
                        if (cuttData) {
                            const ca = cuttData[i + 3];
                            const cr = cuttData[i];
                            const cg = cuttData[i + 1];
                            const cb = cuttData[i + 2];

                            // In cutt_A (1).png, wall cutout is transparent (ca < 30) or pure flat white background
                            const isPureWhite = (cr >= 252 && cg >= 252 && cb >= 252);
                            if (ca < 30 || isPureWhite) {
                                cutoutFactor = 1.0;
                            } else if (ca < 220) {
                                // Subpixel anti-aliased edge transition for razor-sharp clarity
                                cutoutFactor = (220 - ca) / 190.0;
                            } else {
                                // ca >= 220: authentic opaque photo foreground object
                                cutoutFactor = 0.0;
                            }
                        } else {
                            cutoutFactor = 1.0;
                        }

                        let isFloor = 0;
                        let isWall = 0;
                        let wallColorVal = 0;

                        if (cutoutFactor > 0.02) {
                            // 2. SURFACE DETECTION FROM detect_floor_wall.png:
                            // A. FLOOR: Blue floor in detect_floor_wall.png
                            const isFloorDet = (detB >= 120 && (detB - detR) >= 25 && (detB - detG) >= 20);

                            if (isFloorDet) {
                                isFloor = Math.round(cutoutFactor * 255);
                            } else {
                                // B. WALLS:
                                const isCoralWall = (detR >= 135 && (detR - detG) >= 20 && (detR - detB) >= 20);
                                const isGreenWall = (detG >= 115 && (detG - detR) >= 20 && (detG - detB) >= 20);

                                if (faceKey === "right" || isCoralWall) {
                                    // TV Wall (Coral / Orange in customizer)
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 60; // 1 = Coral / TV Wall
                                } else if (faceKey === "left" || isGreenWall) {
                                    // Bed Wall (Green in customizer)
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 180; // 3 = Green / Bed Wall
                                } else if (faceKey === "front") {
                                    // Art Wall (Sky Blue in customizer)
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 120; // 2 = Art Wall
                                } else if (faceKey === "back") {
                                    // Wardrobe Wall
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 60;
                                }
                            }
                        }

                        rawMask[i] = isFloor;          // Channel R = Floor Mask
                        rawMask[i + 1] = isWall;       // Channel G = Wall Mask
                        rawMask[i + 2] = wallColorVal; // Channel B = Wall Color ID (60=TV, 120=Art, 180=Bed)
                        rawMask[i + 3] = 255;
                    }
                } else {
                    // Living Room 1 pipeline (untouched, preserves living room stability)
                    for (let i = 0; i < detectData.length; i += 4) {
                        const origR = origData[i];
                        const origG = origData[i + 1];
                        const origB = origData[i + 2];

                        const detR = detectData[i];
                        const detG = detectData[i + 1];
                        const detB = detectData[i + 2];

                        const detDiff = Math.abs(detR - origR) + Math.abs(detG - origG) + Math.abs(detB - origB);
                        const isUntouchedPhoto = detDiff < 24;

                        let isObjectInCutt = false;
                        let isCutoutPlace = true;
                        if (cuttData) {
                            const ca = cuttData[i + 3];
                            const cr = cuttData[i];
                            const cg = cuttData[i + 1];
                            const cb = cuttData[i + 2];

                            const isFlatWhite = (cr >= 245 && cg >= 245 && cb >= 245);
                            const isTransparent = ca < 128;
                            isCutoutPlace = isTransparent || isFlatWhite;

                            const cuttDiff = Math.abs(cr - origR) + Math.abs(cg - origG) + Math.abs(cb - origB);
                            isObjectInCutt = (!isCutoutPlace) || (cuttDiff < 18 && !isFlatWhite);
                        }

                        let isFloor = 0;
                        let isWall = 0;
                        let wallColorVal = 0;

                        if (!isUntouchedPhoto && !isObjectInCutt && isCutoutPlace) {
                            if (isKitchen) {
                                // Kitchen 4-Wall Euclidean Color Classifier:
                                // 1. Dark Blue Floor: #4350BE (67, 80, 190)
                                // 2. Sky Blue Counter Wall: #64A8E5 (100, 168, 229) -> wallColorVal = 120 (id: 2)
                                // 3. Green Window Wall: #76C971 (118, 201, 113) -> wallColorVal = 180 (id: 3)
                                // 4. Dark Rose Dining Wall: #D16D70 (209, 109, 112) -> wallColorVal = 60 (id: 1)
                                // 5. Bright Orange Fridge Wall: #ff6300 (255, 99, 0) -> wallColorVal = 240 (id: 4)
                                const distFloor = Math.hypot(detR - 67, detG - 80, detB - 190);
                                const distSkyBlue = Math.hypot(detR - 100, detG - 168, detB - 229);
                                const distGreen = Math.hypot(detR - 118, detG - 201, detB - 113);
                                const distDarkRose = Math.hypot(detR - 209, detG - 109, detB - 112);
                                const distOrange = Math.hypot(detR - 255, detG - 99, detB - 0);

                                const minDist = Math.min(distFloor, distSkyBlue, distGreen, distDarkRose, distOrange);
                                if (minDist < 85) {
                                    if (minDist === distFloor && (detB > detR + 15) && (detB > detG + 15)) {
                                        isFloor = 255;
                                    } else if (minDist === distSkyBlue && (detB > detR + 25) && detG >= 115) {
                                        isWall = 255;
                                        wallColorVal = 120; // 2 = Center Counter Wall (Sky-Blue #64A8E5)
                                    } else if (minDist === distGreen && (detG > detR + 20) && (detG > detB + 20)) {
                                        isWall = 255;
                                        wallColorVal = 180; // 3 = Window Wall (Green #76C971)
                                    } else if (minDist === distDarkRose && (detR > detG + 20) && (detR > detB + 20)) {
                                        isWall = 255;
                                        wallColorVal = 60;  // 1 = Dining Wall (Dark Rose #D16D70)
                                    } else if (minDist === distOrange && detR >= 180 && detB <= 70) {
                                        isWall = 255;
                                        wallColorVal = 240; // 4 = Fridge Wall (Orange #ff6300)
                                    }
                                }
                            } else {
                                // Sky-Blue Wall has high green (detG >= 115) - check before floor so it is NEVER misclassified as floor!
                                if (detB >= 140 && detG >= 115 && (detB - detR) >= 25) {
                                    isWall = 255;
                                    wallColorVal = 120;
                                } else if (detB >= 120 && (detB - detR) >= 25 && (detB - detG) >= 20 && detR <= 120 && detG <= 110) {
                                    isFloor = 255;
                                } else if (detR >= 170 && detG >= 45 && detG <= 145 && detB <= 65) {
                                    isWall = 255;
                                    wallColorVal = 240; // 4 = Left Wall (#ff6300)
                                } else if (detG >= 115 && (detG - detR) >= 20 && (detG - detB) >= 20) {
                                    isWall = 255;
                                    wallColorVal = 180;
                                } else if (detR >= 135 && (detR - detG) >= 20 && (detR - detB) >= 20) {
                                    isWall = 255;
                                    wallColorVal = 60;
                                } else if (detB >= 140 && detG >= 95 && (detB - detR) >= 30) {
                                    isWall = 255;
                                    wallColorVal = 120;
                                }
                            }
                        }

                        rawMask[i] = isFloor;
                        rawMask[i + 1] = isWall;
                        rawMask[i + 2] = wallColorVal;
                        rawMask[i + 3] = 255;
                    }
                }

                // For bedroom, rawMask has exact subpixel edges from cutt_A (1).png - NO dilation needed!
                const finalMask = isBedroom
                    ? rawMask
                    : erodeMask1px(rawMask, targetW, targetH);

                for (let i = 0; i < detectData.length; i++) {
                    detectData[i] = finalMask[i];
                }

                ctx.putImageData(detectImgData, 0, 0);
                return c;
            };

            const leftMask = createSemanticMaskFace(imgDetect, 0, 0, faceDW, faceDH, faceW, faceH, left, leftCut, "left");
            const rightMask = createSemanticMaskFace(imgDetect, faceDW, 0, faceDW, faceDH, faceW, faceH, right, rightCut, "right");
            const frontMask = createSemanticMaskFace(imgDetect, 0, faceDH, faceDW, faceDH, faceW, faceH, front, frontCut, "front");
            const backMask = createSemanticMaskFace(imgDetect, faceDW, faceDH, faceDW, faceDH, faceW, faceH, back, backCut, "back");

            // Top face (ceiling) has no floor or wall tiles
            const topMask = document.createElement("canvas");
            topMask.width = faceWB;
            topMask.height = faceHB;
            const topCtx = topMask.getContext("2d");
            topCtx.fillStyle = "rgb(0, 0, 0)";
            topCtx.fillRect(0, 0, faceWB, faceHB);

            // Floor face (nadir) from cutt_B (1).png masking area:
            const cuttFaceWB = Math.floor((imgCuttB.naturalWidth || imgCuttB.width) / 2);
            const cuttFaceHB = imgCuttB.naturalHeight || imgCuttB.height;
            const floorMaskCanvas = document.createElement("canvas");
            floorMaskCanvas.width = faceWB;
            floorMaskCanvas.height = faceHB;
            const floorMaskCtx = floorMaskCanvas.getContext("2d", { willReadFrequently: true });
            floorMaskCtx.drawImage(imgCuttB, cuttFaceWB, 0, cuttFaceWB, cuttFaceHB, 0, 0, faceWB, faceHB);
            const floorImgData = floorMaskCtx.getImageData(0, 0, faceWB, faceHB);
            const floorData = floorImgData.data;

            // Also get glossy_B (1).png nadir floor photo for verification:
            const origFloorCtx = floor.getContext("2d", { willReadFrequently: true });
            const origFloorData = origFloorCtx.getImageData(0, 0, faceWB, faceHB).data;

            const rawFloorMask = new Uint8ClampedArray(floorData.length);

            for (let i = 0; i < floorData.length; i += 4) {
                const a = floorData[i + 3];
                const r = floorData[i];
                const g = floorData[i + 1];
                const b = floorData[i + 2];

                const origR = origFloorData[i];
                const origG = origFloorData[i + 1];
                const origB = origFloorData[i + 2];

                // In cutt_B, floor cutout is transparent (a < 128) OR pure flat white (r, g, b >= 240)
                const isFlatWhite = r >= 240 && g >= 240 && b >= 240;
                const isTransparent = a < 128;
                const isFloorCutout = isTransparent || isFlatWhite;

                // Check if it matches the authentic armchair/furniture object:
                const diffOrig = Math.abs(r - origR) + Math.abs(g - origG) + Math.abs(b - origB);
                const isArmchairObject = (!isFloorCutout) || (diffOrig < 18 && !isFlatWhite);

                if (isFloorCutout && !isArmchairObject) {
                    rawFloorMask[i] = 255;     // R = Floor
                    rawFloorMask[i + 1] = 0;   // G = Wall
                    rawFloorMask[i + 2] = 0;
                    rawFloorMask[i + 3] = 255;
                } else {
                    rawFloorMask[i] = 0;
                    rawFloorMask[i + 1] = 0;
                    rawFloorMask[i + 2] = 0;
                    rawFloorMask[i + 3] = 255;
                }
            }

            const erodedFloorMask = erodeMask1px(rawFloorMask, faceWB, faceHB);
            for (let i = 0; i < floorData.length; i++) {
                floorData[i] = erodedFloorMask[i];
            }
            floorMaskCtx.putImageData(floorImgData, 0, 0);

            const maskFaces = {
                front: frontMask,
                back: backMask,
                right: rightMask,
                left: leftMask,
                top: topMask,
                floor: floorMaskCanvas,
            };

            // Convert 6 cubic mask faces into 2:1 Equirectangular mask texture
            // Channel R = Floor Mask (Blue from detect_floor_wall + cutt_B nadir)
            // Channel G = Wall Mask (differentiated walls from detect_floor_wall)
            // Channel B = Wall Color ID (60=Orange, 120=Sky-Blue, 180=Green)
            const maskTexture = convertCubeMapToEquirectangular(maskFaces, false);
            maskTexture.colorSpace = THREE.NoColorSpace;
            maskTexture.generateMipmaps = false;
            maskTexture.minFilter = THREE.LinearFilter;
            maskTexture.magFilter = THREE.LinearFilter;
            maskTexture.wrapS = THREE.RepeatWrapping;
            maskTexture.wrapT = THREE.ClampToEdgeWrapping;
            maskTexture.needsUpdate = true;

            textureCache.set(baseUrl, { texture: originalTexture, maskTexture });
            textureCache.set(baseDir, { texture: originalTexture, maskTexture });
            console.log(`[360 Panorama] Original room photo and floor/wall mask textures ready for ${baseDir}!`);
            if (onSuccess) onSuccess(originalTexture, baseUrl, maskTexture);
        } catch (err) {
            console.warn(`Failed to convert panorama for ${baseDir}:`, err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const onImgError = (source) => {
        console.warn(`Failed to load room image: ${source} from ${baseDir}`);
        if (!hasHandledError) {
            hasHandledError = true;
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const loadSingleImage = (candidateList, onDone, onFail) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        let idx = 0;
        const tryNext = () => {
            if (idx >= candidateList.length) {
                console.warn(`[360 Panorama] All candidates failed for:`, candidateList);
                if (onFail) onFail();
                return;
            }
            img.src = candidateList[idx++];
        };
        img.onload = () => onDone(img);
        img.onerror = () => tryNext();
        tryNext();
        return img;
    };

    loadSingleImage(candidates.glossyA, (img) => { imgA = img; onImageLoad(); }, () => onImgError("glossy_A"));
    loadSingleImage(candidates.cuttA, (img) => { imgCutA = img; onImageLoad(); }, () => onImgError("cutt_A"));
    loadSingleImage(candidates.glossyB, (img) => { imgB = img; onImageLoad(); }, () => onImgError("glossy_B"));
    loadSingleImage(candidates.detect, (img) => { imgDetect = img; onImageLoad(); }, () => onImgError("detect_floor_wall"));
    loadSingleImage(candidates.cuttB, (img) => { imgCuttB = img; onImageLoad(); }, () => onImgError("cutt_B"));
}

/**
 * Dynamically loads, composites, and slices Bedroom 1:
 * - glossy_A (1).png: 4 cubemap vertical wall faces (upside down in atlas, rotated 180 to upright):
 *     • Bottom-Right (faceW, faceH): Balcony (Glass sliding doors looking out over bay/terrace) -> FRONT (+Z)
 *     • Top-Right (faceW, 0): TV Console Wall (TV on console & desk) -> RIGHT (+X)
 *     • Top-Left (0, 0): King Bed Wall (Bed with pillows, headboard & 2 hanging lamps) -> BACK (-Z)
 *     • Bottom-Left (0, faceH): Bedroom Entry Wall (Wooden door & daybed) -> LEFT (-X)
 * - glossy_B (1).png:
 *     • Left half (0, 0, faceWB, faceHB): Ceiling zenith -> TOP (+Y)
 *     • Right half (faceWB, 0, faceWB, faceHB): Floor nadir (bed foot runner and tiled floor) -> FLOOR (-Y)
 * - detect_floor_wall.png (already upright, 4096x4096):
 *     • Top-Right (faceDW, 0): Balcony -> for FRONT
 *     • Bottom-Right (faceDW, faceDH): TV Console Wall (Sky-Blue #55a2f2) -> for RIGHT (wallColorId = 2)
 *     • Bottom-Left (0, faceDH): King Bed Wall (Coral #e06c6c) -> for BACK (wallColorId = 1)
 *     • Top-Left (0, 0): Bedroom Entry Door Wall (Green #66d066) -> for LEFT (wallColorId = 3)
 *     • Blue (#3344dc / detB >= 130, detG < 130): Floor area -> for FLOOR (mask Channel R)
 * - cutt_A (1).png: Authentic foreground physical objects (bed, pillows, lamps, wooden door, TV console, desk, chairs, curtains)
 * - cutt_B (1).png: Authentic floor nadir object cutouts (bed foot runner)
 */
export function loadBedroom1Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    const baseDir = (typeof baseUrl === "string" && baseUrl.trim() && !baseUrl.match(/\.(png|jpe?g|webp)$/i))
        ? baseUrl.replace(/\/+$/, "")
        : "/panaroma/bedroom/bedroom_1";
    textureCache.delete(baseUrl);
    textureCache.delete(baseDir);
    textureCache.delete("/panaroma/bedroom/bedroom_1");
    textureCache.delete("bedroom_1");

    const candidates = {
        glossyA: [
            `${baseDir}/glossy_A (1).png`,
            `${baseDir}/glossy_A.png`,
            "/panaroma/bedroom/bedroom_1/glossy_A (1).png",
            "/panaroma/bedroom/bedroom_1/glossy_A.png",
        ],
        glossyB: [
            `${baseDir}/glossy_B (1).png`,
            `${baseDir}/glossy_B.png`,
            "/panaroma/bedroom/bedroom_1/glossy_B (1).png",
            "/panaroma/bedroom/bedroom_1/glossy_B.png",
        ],
        detect: [
            `${baseDir}/detect_floor_wall.png`,
            `${baseDir}/detect_floor_wall.jpg`,
            "/panaroma/bedroom/bedroom_1/detect_floor_wall.png",
        ],
        cuttA: [
            `${baseDir}/cutt_A (1).png`,
            `${baseDir}/cutt_A.png`,
            "/panaroma/bedroom/bedroom_1/cutt_A (1).png",
            "/panaroma/bedroom/bedroom_1/cutt_A.png",
        ],
        cuttB: [
            `${baseDir}/cutt_B (1).png`,
            `${baseDir}/cutt_B.png`,
            "/panaroma/bedroom/bedroom_1/cutt_B (1).png",
            "/panaroma/bedroom/bedroom_1/cutt_B.png",
        ],
    };

    console.log(`[360 Panorama] Loading Bedroom 1 assets dynamically from ${baseDir}...`);

    let imgA = null;
    let imgCutA = null;
    let imgB = null;
    let imgDetect = null;
    let imgCuttB = null;

    let loadedCount = 0;
    const totalRequired = 5;
    let hasHandledError = false;

    const onImageLoad = () => {
        loadedCount++;
        if (loadedCount < totalRequired) return;

        try {
            const wA = imgA.naturalWidth || imgA.width;
            const hA = imgA.naturalHeight || imgA.height;
            const faceW = Math.floor(wA / 2);
            const faceH = Math.floor(hA / 2);

            const wB = imgB.naturalWidth || imgB.width;
            const hB = imgB.naturalHeight || imgB.height;
            const faceWB = Math.floor(wB / 2);
            const faceHB = hB;

            const extractFlipY = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(0, targetH);
                ctx.scale(1, -1);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            const extractIdentity = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d", { willReadFrequently: true });
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                return c;
            };

            const extractRotate90CW = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d", { willReadFrequently: true });
                ctx.save();
                ctx.translate(targetW, 0);
                ctx.rotate(Math.PI / 2);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetH, targetW);
                ctx.restore();
                return c;
            };

            // Master Compositor: Preserves 100% authentic original image colors from glossy_A and glossy_B
            const compositeBedroomForeground = (baseCanvas) => {
                return baseCanvas;
            };

            // 1. EXTRACT 4 WALL FACES from imgA (glossy_A (1).png) upright:
            // Inverted Y (OpenGL UV coordinates) is flipped to standard screen coordinates (scale(1, -1)):
            // - Top-Left (0, 0): King Bed & Headboard Wall -> FRONT (+Z, centered at lon=180 in panorama)
            // - Bottom-Right (faceW, faceH): Balcony & Desk Wall -> RIGHT (+X, to the right of Bed)
            // - Top-Right (faceW, 0): TV Console Wall -> BACK (-Z, opposite Bed at lon=0)
            // - Bottom-Left (0, faceH): Entry Door & Daybed Wall -> LEFT (-X, to the left of Bed)
            const front = extractFlipY(imgA, 0, 0, faceW, faceH);
            const right = extractFlipY(imgA, faceW, faceH, faceW, faceH);
            const back = extractFlipY(imgA, faceW, 0, faceW, faceH);
            const left = extractFlipY(imgA, 0, faceH, faceW, faceH);

            // 2. EXTRACT 4 FOREGROUND OBJECT CUTOUT FACES from imgCutA (cutt_A (1).png):
            const wCutA = imgCutA.naturalWidth || imgCutA.width;
            const hCutA = imgCutA.naturalHeight || imgCutA.height;
            const faceCutW = Math.floor(wCutA / 2);
            const faceCutH = Math.floor(hCutA / 2);

            const frontCut = extractFlipY(imgCutA, 0, 0, faceCutW, faceCutH, faceW, faceH);
            const rightCut = extractFlipY(imgCutA, faceCutW, faceCutH, faceCutW, faceCutH, faceW, faceH);
            const backCut = extractFlipY(imgCutA, faceCutW, 0, faceCutW, faceCutH, faceW, faceH);
            const leftCut = extractFlipY(imgCutA, 0, faceCutH, faceCutW, faceCutH, faceW, faceH);

            // Composite crisp authentic foreground physical objects over matte room walls:
            compositeBedroomForeground(front, frontCut, true);
            compositeBedroomForeground(right, rightCut, true);
            compositeBedroomForeground(back, backCut, true);
            compositeBedroomForeground(left, leftCut, true);

            // 3. EXTRACT CEILING ZENITH AND FLOOR NADIR from imgB and imgCuttB:
            // Top ceiling is rotated 90 deg clockwise so the downlights run along the Door-Balcony walkway aisle,
            // the smoke detector sits in the open ceiling towards the TV console, and the drop-ceiling cove
            // tray aligns flush with the King Bed headboard wooden canopy without cutting lights in half.
            // Floor nadir is flipped vertically (extractFlipY) matching OpenGL texture UV inversion so bed
            // duvet connects seamlessly to headboard and runner remains horizontal across the bed.
            const top = extractRotate90CW(imgB, 0, 0, faceWB, faceHB);
            const floor = extractFlipY(imgB, faceWB, 0, faceWB, faceHB, faceWB, faceHB);

            const wCutB = imgCuttB.naturalWidth || imgCuttB.width;
            const hCutB = imgCuttB.naturalHeight || imgCuttB.height;
            const faceCutWB = Math.floor(wCutB / 2);
            const faceCutHB = hCutB;

            const topCut = extractRotate90CW(imgCuttB, 0, 0, faceCutWB, faceCutHB, faceWB, faceHB);
            const floorCut = extractFlipY(imgCuttB, faceCutWB, 0, faceCutWB, faceCutHB, faceWB, faceHB);

            compositeBedroomForeground(top, topCut, false);
            compositeBedroomForeground(floor, floorCut, false);

            const glossyFaces = { front, back, right, left, top, floor };
            const originalTexture = convertCubeMapToEquirectangular(glossyFaces, false, false);
            optimizePanoramaTexture(originalTexture, maxAnisotropy);

            // 4. EXTRACT SEMANTIC WALL & FLOOR MASKS:
            // imgDetect (detect_floor_wall.png) is ALREADY upright:
            // - Bottom-Left (0, faceDH): King Bed Wall (Coral #e06c6c) -> FRONT (+Z)
            // - Top-Right (faceDW, 0): Balcony & Desk -> RIGHT (+X)
            // - Bottom-Right (faceDW, faceDH): TV Wall (Sky Blue #55a2f2) -> BACK (-Z)
            // - Top-Left (0, 0): Bedroom Entry Door Wall (Green #66d066) -> LEFT (-X)
            const dW = imgDetect.naturalWidth || imgDetect.width;
            const dH = imgDetect.naturalHeight || imgDetect.height;
            const faceDW = Math.floor(dW / 2);
            const faceDH = Math.floor(dH / 2);

            const createBedroomMaskFace = (detectImg, sx, sy, sw, sh, targetW, targetH, cuttFaceCanvas, faceKey = "front") => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(detectImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
                const detectImgData = ctx.getImageData(0, 0, targetW, targetH);
                const detectData = detectImgData.data;

                // Cutout data for foreground object isolation from cutt_A
                let cuttData = null;
                if (cuttFaceCanvas) {
                    const cCtx = cuttFaceCanvas.getContext("2d");
                    cuttData = cCtx.getImageData(0, 0, targetW, targetH).data;
                }

                const rawMask = new Uint8ClampedArray(detectData.length);

                for (let i = 0; i < detectData.length; i += 4) {
                    const detR = detectData[i];
                    const detG = detectData[i + 1];
                    const detB = detectData[i + 2];

                    // 1. Foreground object protection from cutt_A:
                    // Transparent (ca < 30) or pure white (cr, cg, cb >= 250) means wall/tile area.
                    // Opaque photo pixels (bed, pillows, lamps, TV, console, desk, door, chairs) must NOT receive tiles!
                    let cutoutFactor = 0.0;
                    if (cuttData) {
                        const ca = cuttData[i + 3];
                        const cr = cuttData[i];
                        const cg = cuttData[i + 1];
                        const cb = cuttData[i + 2];

                        const isPureWhite = (cr >= 250 && cg >= 250 && cb >= 250);
                        if (ca < 30 || isPureWhite) {
                            cutoutFactor = 1.0;
                        } else if (ca < 220) {
                            cutoutFactor = (220 - ca) / 190.0;
                        } else {
                            cutoutFactor = 0.0;
                        }
                    } else {
                        cutoutFactor = 1.0;
                    }

                    let isFloor = 0;
                    let isWall = 0;
                    let wallColorVal = 0;

                    if (cutoutFactor > 0.02) {
                        // 2. Surface detection from detect_floor_wall.png:
                        const distFloor = Math.hypot(detR - 67, detG - 80, detB - 190);
                        const distSkyBlue = Math.hypot(detR - 100, detG - 168, detB - 229);
                        const distGreen = Math.hypot(detR - 118, detG - 201, detB - 113);
                        const distDarkRose = Math.hypot(detR - 209, detG - 109, detB - 112);
                        const distOrange = Math.hypot(detR - 255, detG - 99, detB - 0);
                        const minDist = Math.min(distFloor, distSkyBlue, distGreen, distDarkRose, distOrange);

                        if (minDist < 85) {
                            if (minDist === distFloor && (detB > detR + 15) && (detB > detG + 15)) {
                                isFloor = Math.round(cutoutFactor * 255);
                            } else if (minDist === distSkyBlue && (detB > detR + 25) && detG >= 115) {
                                isWall = Math.round(cutoutFactor * 255);
                                wallColorVal = 120; // 2 = Sky-Blue Wall
                            } else if (minDist === distGreen && (detG > detR + 20) && (detG > detB + 20)) {
                                isWall = Math.round(cutoutFactor * 255);
                                wallColorVal = 180; // 3 = Green Wall
                            } else if (minDist === distDarkRose && (detR > detG + 20) && (detR > detB + 20)) {
                                isWall = Math.round(cutoutFactor * 255);
                                wallColorVal = 60;  // 1 = Coral / Dark Rose Wall
                            } else if (minDist === distOrange && detR >= 180 && detB <= 70) {
                                isWall = Math.round(cutoutFactor * 255);
                                wallColorVal = 240; // 4 = Orange Wall (#ff6300)
                            }
                        } else {
                            const isFloorDet = (detB >= 130 && (detB - detR) >= 40 && (detB - detG) >= 30 && detG < 130);

                            if (isFloorDet) {
                                isFloor = Math.round(cutoutFactor * 255);
                            } else {
                                const isCoralWall = (detR >= 155 && (detR - detG) >= 30 && (detR - detB) >= 30);
                                const isBlueWall = (detB >= 155 && detG >= 125 && (detB - detR) >= 40 && (detG - detR) >= 20);
                                const isGreenWall = (detG >= 135 && (detG - detR) >= 30 && (detG - detB) >= 30);
                                const isOrangeWall = (detR >= 180 && detB <= 65);

                                if (isCoralWall) {
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 60; // 1 = Coral Wall
                                } else if (isBlueWall) {
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 120; // 2 = Sky-Blue Wall
                                } else if (isGreenWall) {
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 180; // 3 = Green Wall
                                } else if (isOrangeWall) {
                                    isWall = Math.round(cutoutFactor * 255);
                                    wallColorVal = 240; // 4 = Orange Wall (#ff6300)
                                }
                            }
                        }
                    }

                    rawMask[i] = isFloor;          // Channel R = Floor Mask
                    rawMask[i + 1] = isWall;       // Channel G = Wall Mask
                    rawMask[i + 2] = wallColorVal; // Channel B = Wall Color ID (60=Bed, 120=TV, 180=Door)
                    rawMask[i + 3] = 255;
                }

                for (let i = 0; i < detectData.length; i++) {
                    detectData[i] = rawMask[i];
                }

                ctx.putImageData(detectImgData, 0, 0);
                return c;
            };

            const frontMask = createBedroomMaskFace(imgDetect, 0, faceDH, faceDW, faceDH, faceW, faceH, frontCut, "front");
            const rightMask = createBedroomMaskFace(imgDetect, faceDW, 0, faceDW, faceDH, faceW, faceH, rightCut, "right");
            const backMask = createBedroomMaskFace(imgDetect, faceDW, faceDH, faceDW, faceDH, faceW, faceH, backCut, "back");
            const leftMask = createBedroomMaskFace(imgDetect, 0, 0, faceDW, faceDH, faceW, faceH, leftCut, "left");

            // Top face (ceiling) has no floor or wall tiles
            const topMask = document.createElement("canvas");
            topMask.width = faceWB;
            topMask.height = faceHB;
            const topCtx = topMask.getContext("2d");
            topCtx.fillStyle = "rgb(0, 0, 0)";
            topCtx.fillRect(0, 0, faceWB, faceHB);

            // Floor face (nadir) from cutt_B (1).png (flipped vertically to match floor nadir):
            const floorMaskCanvas = document.createElement("canvas");
            floorMaskCanvas.width = faceWB;
            floorMaskCanvas.height = faceHB;
            const floorMaskCtx = floorMaskCanvas.getContext("2d");
            floorMaskCtx.save();
            floorMaskCtx.translate(0, faceHB);
            floorMaskCtx.scale(1, -1);
            floorMaskCtx.drawImage(imgCuttB, faceCutWB, 0, faceCutWB, faceCutHB, 0, 0, faceWB, faceHB);
            floorMaskCtx.restore();
            const floorImgData = floorMaskCtx.getImageData(0, 0, faceWB, faceHB);
            const floorData = floorImgData.data;

            for (let i = 0; i < floorData.length; i += 4) {
                const a = floorData[i + 3];
                // In cutt_B, floor cutout is transparent (a < 100)
                const isFloorCutout = (a < 100);

                if (isFloorCutout) {
                    floorData[i] = 255;     // Channel R = Floor
                    floorData[i + 1] = 0;   // Channel G = Wall
                    floorData[i + 2] = 0;
                    floorData[i + 3] = 255;
                } else {
                    // Bed foot runner is an authentic foreground object:
                    floorData[i] = 0;
                    floorData[i + 1] = 0;
                    floorData[i + 2] = 0;
                    floorData[i + 3] = 255;
                }
            }
            floorMaskCtx.putImageData(floorImgData, 0, 0);

            const maskFaces = {
                front: frontMask,
                back: backMask,
                right: rightMask,
                left: leftMask,
                top: topMask,
                floor: floorMaskCanvas,
            };

            const maskTexture = convertCubeMapToEquirectangular(maskFaces, false, true);
            maskTexture.colorSpace = THREE.NoColorSpace;
            maskTexture.generateMipmaps = false;
            maskTexture.minFilter = THREE.LinearFilter;
            maskTexture.magFilter = THREE.LinearFilter;
            maskTexture.wrapS = THREE.RepeatWrapping;
            maskTexture.wrapT = THREE.ClampToEdgeWrapping;
            maskTexture.needsUpdate = true;

            textureCache.set(baseUrl, { texture: originalTexture, maskTexture });
            textureCache.set(baseDir, { texture: originalTexture, maskTexture });
            console.log(`[360 Panorama] Original room photo and floor/wall mask textures ready for Bedroom 1 (${baseDir})!`);
            if (onSuccess) onSuccess(originalTexture, baseUrl, maskTexture);
        } catch (err) {
            console.warn(`Failed to convert panorama for Bedroom 1 (${baseDir}):`, err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const onImgError = (source) => {
        console.warn(`Failed to load Bedroom 1 room image: ${source} from ${baseDir}`);
        if (!hasHandledError) {
            hasHandledError = true;
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const loadSingleImage = (candidateList, onDone, onFail) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        let idx = 0;
        const tryNext = () => {
            if (idx >= candidateList.length) {
                console.warn(`[360 Panorama] All candidates failed for Bedroom 1:`, candidateList);
                if (onFail) onFail();
                return;
            }
            img.src = candidateList[idx++];
        };
        img.onload = () => onDone(img);
        img.onerror = () => tryNext();
        tryNext();
        return img;
    };

    loadSingleImage(candidates.glossyA, (img) => { imgA = img; onImageLoad(); }, () => onImgError("glossy_A"));
    loadSingleImage(candidates.cuttA, (img) => { imgCutA = img; onImageLoad(); }, () => onImgError("cutt_A"));
    loadSingleImage(candidates.glossyB, (img) => { imgB = img; onImageLoad(); }, () => onImgError("glossy_B"));
    loadSingleImage(candidates.detect, (img) => { imgDetect = img; onImageLoad(); }, () => onImgError("detect_floor_wall"));
    loadSingleImage(candidates.cuttB, (img) => { imgCuttB = img; onImageLoad(); }, () => onImgError("cutt_B"));
}

/**
 * Dynamically loads, extracts, composites and slices bathroom 1:
 * - glossy_A.png & glossy_B.png: Room illumination capture for walls and floors (transparent cutout holes for fixtures)
 * - cutt_A.png & cutt_B.png: Authentic foreground physical objects (shower panel, shower head, marble niche column with bottles/towels, wooden door, vanity, toilet, stool, slatted shower floor, ceiling vent)
 * - detect_floor_wall.jpeg: Surface detection with Left Wall = #ff6300 (Orange), Green Wall (Shower), Blue Wall (Vanity), Coral Wall (Toilet & Door), Floor (Blue)
 */
export function loadBathroom1Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    textureCache.delete(baseUrl);
    const baseDir = (typeof baseUrl === "string" && baseUrl.trim() && !baseUrl.match(/\.(png|jpe?g|webp)$/i))
        ? baseUrl.replace(/\/+$/, "")
        : "/panaroma/bathroom/bathroom_1";

    const candidates = {
        glossyA: [
            `${baseDir}/glossy_A.png`,
            `${baseDir}/glossy_A (1).png`,
            "/panaroma/bathroom/bathroom_1/glossy_A.png",
            "/panaroma/bathroom/bathroom_1/glossy_A (1).png",
        ],
        glossyB: [
            `${baseDir}/glossy_B.png`,
            `${baseDir}/glossy_B (1).png`,
            "/panaroma/bathroom/bathroom_1/glossy_B.png",
            "/panaroma/bathroom/bathroom_1/glossy_B (1).png",
        ],
        detect: [
            `${baseDir}/detect_floor_wall.jpeg`,
            `${baseDir}/detect_floor_wall.jpg`,
            `${baseDir}/detect_floor_wall.png`,
            "/panaroma/bathroom/bathroom_1/detect_floor_wall.jpeg",
        ],
        cuttA: [
            `${baseDir}/cutt_A.png`,
            `${baseDir}/cutt_A (1).png`,
            `${baseDir}/cutt_a.png`,
            "/panaroma/bathroom/bathroom_1/cutt_A.png",
            "/panaroma/bathroom/bathroom_1/cutt_A (1).png",
        ],
        cuttB: [
            `${baseDir}/cutt_B.png`,
            `${baseDir}/cutt_B (1).png`,
            `${baseDir}/cutt_b.png`,
            "/panaroma/bathroom/bathroom_1/cutt_B.png",
            "/panaroma/bathroom/bathroom_1/cutt_B (1).png",
        ],
    };

    console.log(`[360 Panorama] Loading bathroom assets from ${baseDir}...`);

    let imgA = null;
    let imgCutA = null;
    let imgB = null;
    let imgDetect = null;
    let imgCuttB = null;

    let loadedCount = 0;
    const totalRequired = 5;
    let hasHandledError = false;

    const onImageLoad = () => {
        loadedCount++;
        if (loadedCount < totalRequired) return;

        try {
            const wA = imgA.naturalWidth || imgA.width;
            const hA = imgA.naturalHeight || imgA.height;
            const faceW = Math.floor(wA / 2);
            const faceH = Math.floor(hA / 2);

            const extractRotate180 = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(targetW, targetH);
                ctx.rotate(Math.PI);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            const extractIdentity = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                return c;
            };

            // Master Compositor: Places authentic foreground physical objects from cutt over the base room from glossy
            // Eliminates pitch-black cutout silhouettes and ensures photorealistic surfaces!
            const compositeBathroomForeground = (baseCanvas, cutCanvas) => {
                if (!baseCanvas || !cutCanvas) return baseCanvas;
                const bCtx = baseCanvas.getContext("2d");
                const cCtx = cutCanvas.getContext("2d");
                const bImg = bCtx.getImageData(0, 0, baseCanvas.width, baseCanvas.height);
                const cImg = cCtx.getImageData(0, 0, cutCanvas.width, cutCanvas.height);
                const bd = bImg.data;
                const cd = cImg.data;
                const len = bd.length;

                // Detect if cutCanvas has an authentic alpha channel (transparent background)
                let hasCutAlpha = false;
                for (let i = 3; i < len; i += 32) {
                    if (cd[i] < 200) {
                        hasCutAlpha = true;
                        break;
                    }
                }

                for (let i = 0; i < len; i += 4) {
                    const br = bd[i];
                    const bg = bd[i + 1];
                    const bb = bd[i + 2];
                    const ba = bd[i + 3];

                    const cr = cd[i];
                    const cg = cd[i + 1];
                    const cb = cd[i + 2];
                    const ca = cd[i + 3];

                    // Check if base has a cutout hole (transparent or solid dark masked area)
                    const isBaseHole = (ba < 100) || (br <= 30 && bg <= 30 && bb <= 30);

                    // Determine if cutCanvas has an authentic foreground physical object
                    let hasObject = false;
                    let objAlpha = 1.0;

                    if (hasCutAlpha) {
                        // With alpha channel: any non-transparent pixel is an authentic physical object
                        // (shower column, shower head, marble niche, towels, bottles, door, vanity, stool, etc.)
                        if (ca > 20) {
                            hasObject = true;
                            objAlpha = ca / 255.0;
                        }
                    } else {
                        // Without alpha channel: objects are non-pure-white pixels, or anything inside a base hole
                        const isPureWhiteBg = (cr >= 252 && cg >= 252 && cb >= 252);
                        if (!isPureWhiteBg || isBaseHole) {
                            hasObject = true;
                            objAlpha = 1.0;
                        }
                    }

                    if (hasObject) {
                        if (isBaseHole || objAlpha >= 0.95) {
                            bd[i] = cr;
                            bd[i + 1] = cg;
                            bd[i + 2] = cb;
                            bd[i + 3] = 255;
                        } else {
                            bd[i] = Math.round(cr * objAlpha + br * (1.0 - objAlpha));
                            bd[i + 1] = Math.round(cg * objAlpha + bg * (1.0 - objAlpha));
                            bd[i + 2] = Math.round(cb * objAlpha + bb * (1.0 - objAlpha));
                            bd[i + 3] = 255;
                        }
                    } else if (isBaseHole) {
                        // Base was a cutout hole, but cutCanvas had no object here (e.g. wall gap)
                        // Fill with clean bright wall color instead of pitch black
                        bd[i] = 248;
                        bd[i + 1] = 248;
                        bd[i + 2] = 248;
                        bd[i + 3] = 255;
                    } else {
                        // Base is intact wall or floor; ensure fully opaque
                        bd[i + 3] = 255;
                    }
                }
                bCtx.putImageData(bImg, 0, 0);
                return baseCanvas;
            };

            // 1. Extract 4 wall faces from imgA (glossy_A) and imgCutA (cutt_A):
            // - Top-Right (faceW, 0) rotated 180 = Front Wall (+Z: Vanity & Mirror)
            // - Bottom-Left (0, faceH) rotated 180 = Right Wall (+X: Shower & Niche)
            // - Top-Left (0, 0) rotated 180 = Back Wall (-Z: Toilet & Door)
            // - Bottom-Right (faceW, faceH) rotated 180 = Left Wall (-X: Window Wall #ff6300)
            const front = extractRotate180(imgA, faceW, 0, faceW, faceH);
            const right = extractRotate180(imgA, 0, faceH, faceW, faceH);
            const back = extractRotate180(imgA, 0, 0, faceW, faceH);
            const left = extractRotate180(imgA, faceW, faceH, faceW, faceH);

            const wCutA = imgCutA.naturalWidth || imgCutA.width;
            const hCutA = imgCutA.naturalHeight || imgCutA.height;
            const faceCutW = Math.floor(wCutA / 2);
            const faceCutH = Math.floor(hCutA / 2);

            const frontCut = extractRotate180(imgCutA, faceCutW, 0, faceCutW, faceCutH, faceW, faceH);
            const rightCut = extractRotate180(imgCutA, 0, faceCutH, faceCutW, faceCutH, faceW, faceH);
            const backCut = extractRotate180(imgCutA, 0, 0, faceCutW, faceCutH, faceW, faceH);
            const leftCut = extractRotate180(imgCutA, faceCutW, faceCutH, faceCutW, faceCutH, faceW, faceH);

            compositeBathroomForeground(front, frontCut);
            compositeBathroomForeground(right, rightCut);
            compositeBathroomForeground(back, backCut);
            compositeBathroomForeground(left, leftCut);

            // 2. Extract Top (Zenith Ceiling) and Floor (Nadir) from imgB (glossy_B) and imgCuttB (cutt_B):
            const wB = imgB.naturalWidth || imgB.width;
            const hB = imgB.naturalHeight || imgB.height;
            const faceWB = Math.floor(wB / 2);
            const faceHB = hB;

            const top = extractIdentity(imgB, 0, 0, faceWB, faceHB);
            const floor = extractIdentity(imgB, faceWB, 0, faceWB, faceHB);

            const wCutB = imgCuttB.naturalWidth || imgCuttB.width;
            const hCutB = imgCuttB.naturalHeight || imgCuttB.height;
            const faceCutWB = Math.floor(wCutB / 2);
            const faceCutHB = hCutB;

            const topCut = extractIdentity(imgCuttB, 0, 0, faceCutWB, faceCutHB, faceWB, faceHB);
            const floorCut = extractIdentity(imgCuttB, faceCutWB, 0, faceCutWB, faceCutHB, faceWB, faceHB);

            compositeBathroomForeground(top, topCut);
            compositeBathroomForeground(floor, floorCut);

            const glossyFaces = { front, back, right, left, top, floor };
            const originalTexture = convertCubeMapToEquirectangular(glossyFaces, false, false);
            optimizePanoramaTexture(originalTexture, maxAnisotropy);

            // 3. Extract Floor & Multi-Wall Semantic Masks from detect_floor_wall.jpeg:
            const dW = imgDetect.naturalWidth || imgDetect.width;
            const dH = imgDetect.naturalHeight || imgDetect.height;
            const faceDW = Math.floor(dW / 2);
            const faceDH = Math.floor(dH / 2);

            const createBathroomSemanticMaskFace = (detectImg, sx, sy, sw, sh, targetW, targetH, cuttFaceCanvas, faceKey) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(detectImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
                const detectImgData = ctx.getImageData(0, 0, targetW, targetH);
                const detectData = detectImgData.data;

                let cuttData = null;
                let hasCuttAlpha = false;
                if (cuttFaceCanvas) {
                    const cCtx = cuttFaceCanvas.getContext("2d");
                    cuttData = cCtx.getImageData(0, 0, targetW, targetH).data;
                    for (let j = 3; j < cuttData.length; j += 32) {
                        if (cuttData[j] < 200) {
                            hasCuttAlpha = true;
                            break;
                        }
                    }
                }

                const rawMask = new Uint8ClampedArray(detectData.length);

                for (let i = 0; i < detectData.length; i += 4) {
                    const pixelIdx = i >> 2;
                    const pixelY = Math.floor(pixelIdx / targetW);
                    const normY = pixelY / targetH;

                    const detR = detectData[i];
                    const detG = detectData[i + 1];
                    const detB = detectData[i + 2];

                    let isFloor = 0;
                    let isWall = 0;
                    let wallColorVal = 0;

                    // Authentic physical fixtures/objects (dark faucets, shower nozzles, cords)
                    let isObject = false;
                    if (cuttData) {
                        const ca = cuttData[i + 3];
                        const cr = cuttData[i];
                        const cg = cuttData[i + 1];
                        const cb = cuttData[i + 2];
                        if (hasCuttAlpha) {
                            isObject = (ca > 30) && (cr < 235 || cg < 235 || cb < 235);
                        } else {
                            // In cutt_A, dark fixtures overlapping painted wall
                            isObject = (cr < 110 && cg < 110 && cb < 110);
                        }
                    }

                    // Ceiling white / cove lights:
                    const isCeilingWhite = (normY < 0.22) && (detR >= 225 && detG >= 225 && detB >= 225);

                    if (!isCeilingWhite && !isObject) {
                        // 1. Dark Blue floor: #4350BE -> (67, 80, 190)
                        const distFloor = Math.hypot(detR - 67, detG - 80, detB - 190);
                        // 2. Center wall (Sky-Blue): #64A8E5 -> (100, 168, 229)
                        const distSkyBlue = Math.hypot(detR - 100, detG - 168, detB - 229);
                        // 3. Right wall (Green): #76C971 -> (118, 201, 113)
                        const distGreen = Math.hypot(detR - 118, detG - 201, detB - 113);
                        // 4. Back wall (Dark Rose): #D16D70 -> (209, 109, 112)
                        const distDarkRose = Math.hypot(detR - 209, detG - 109, detB - 112);
                        // 5. Left wall (Orange): #ff6300 -> (255, 99, 0)
                        const distOrange = Math.hypot(detR - 255, detG - 99, detB - 0);

                        const minDist = Math.min(distFloor, distSkyBlue, distGreen, distDarkRose, distOrange);

                        if (minDist < 75) {
                            if (minDist === distFloor && (detB > detR + 15) && (detB > detG + 15)) {
                                // #4350BE = floor - dark blue (ONLY floor renders tiles here!)
                                isFloor = 255;
                            } else if (minDist === distSkyBlue && (detB > detR + 25) && detG >= 115) {
                                // #64A8E5 = Center wall - skyblue
                                isWall = 255;
                                wallColorVal = 120; // 2 = Center Wall (Sky-Blue / Vanity)
                            } else if (minDist === distGreen && (detG > detR + 25) && (detG > detB + 25)) {
                                // #76C971 = rightwall - green
                                isWall = 255;
                                wallColorVal = 180; // 3 = Right Wall (Green / Shower)
                            } else if (minDist === distDarkRose && (detR > detG + 25) && (detR > detB + 25) && detB >= 50) {
                                // #D16D70 = back wall - dark rose
                                isWall = 255;
                                wallColorVal = 60;  // 1 = Back Wall (Dark Rose / Toilet & Door)
                            } else if (minDist === distOrange && detR >= 190 && detB <= 65) {
                                // #ff6300 = left wall - orange
                                isWall = 255;
                                wallColorVal = 240; // 4 = Left Wall (#ff6300)
                            }
                        }
                    }

                    rawMask[i] = isFloor;
                    rawMask[i + 1] = isWall;
                    rawMask[i + 2] = wallColorVal;
                    rawMask[i + 3] = 255;
                }

                const erodedMask = erodeMask1px(rawMask, targetW, targetH);
                for (let i = 0; i < detectData.length; i++) {
                    detectData[i] = erodedMask[i];
                }

                ctx.putImageData(detectImgData, 0, 0);
                return c;
            };

            // Quadrants in detect_floor_wall.jpeg (all upright):
            // Top-Left (0, 0): Left Wall (Window, #ff6300)
            // Top-Right (faceDW, 0): Right Wall (Shower, Green)
            // Bottom-Left (0, faceDH): Front Wall (Vanity, Sky-Blue)
            // Bottom-Right (faceDW, faceDH): Back Wall (Toilet & Door, Coral)
            const leftMask = createBathroomSemanticMaskFace(imgDetect, 0, 0, faceDW, faceDH, faceW, faceH, leftCut, "left");
            const rightMask = createBathroomSemanticMaskFace(imgDetect, faceDW, 0, faceDW, faceDH, faceW, faceH, rightCut, "right");
            const frontMask = createBathroomSemanticMaskFace(imgDetect, 0, faceDH, faceDW, faceDH, faceW, faceH, frontCut, "front");
            const backMask = createBathroomSemanticMaskFace(imgDetect, faceDW, faceDH, faceDW, faceDH, faceW, faceH, backCut, "back");

            // Ceiling zenith: 100% black (no tiles ever on ceiling)
            const topMask = document.createElement("canvas");
            topMask.width = faceWB;
            topMask.height = faceHB;
            const topCtx = topMask.getContext("2d");
            topCtx.fillStyle = "rgb(0, 0, 0)";
            topCtx.fillRect(0, 0, faceWB, faceHB);

            // Floor face (nadir) from cutt_B masking area:
            // Extract the nadir floor portion from cutt_B (right half) and glossy_B (right half)
            const cuttFaceWB = Math.floor((imgCuttB.naturalWidth || imgCuttB.width) / 2);
            const cuttFaceHB = imgCuttB.naturalHeight || imgCuttB.height;
            const floorMaskCanvas = document.createElement("canvas");
            floorMaskCanvas.width = faceWB;
            floorMaskCanvas.height = faceHB;
            const floorMaskCtx = floorMaskCanvas.getContext("2d");
            floorMaskCtx.drawImage(imgCuttB, cuttFaceWB, 0, cuttFaceWB, cuttFaceHB, 0, 0, faceWB, faceHB);
            const floorImgData = floorMaskCtx.getImageData(0, 0, faceWB, faceHB);
            const floorData = floorImgData.data;

            const origFloorCtx = floor.getContext("2d");
            const origFloorData = origFloorCtx.getImageData(0, 0, faceWB, faceHB).data;

            const rawFloorMask = new Uint8ClampedArray(floorData.length);

            for (let i = 0; i < floorData.length; i += 4) {
                const a = floorData[i + 3];
                const r = floorData[i];
                const g = floorData[i + 1];
                const b = floorData[i + 2];

                const origR = origFloorData[i];
                const origG = origFloorData[i + 1];
                const origB = origFloorData[i + 2];

                // In cutt_B, floor cutout is black masking space (r<40, g<40, b<40) OR transparent (a < 128) OR flat white (r, g, b >= 245)
                const isBlackMask = (r < 40 && g < 40 && b < 40);
                const isTransparent = a < 128;
                const isFlatWhite = (r >= 245 && g >= 245 && b >= 245);
                const isFloorCutout = isBlackMask || isTransparent || isFlatWhite;

                // Authentic foreground physical objects in cutt_B (or matched against origFloorData):
                const diffOrig = Math.abs(r - origR) + Math.abs(g - origG) + Math.abs(b - origB);
                const isObjectInCuttB = (!isFloorCutout) || (diffOrig < 18 && !isFlatWhite && !isBlackMask);

                // Fixtures visible on the nadir floor (shower slatted tray grooves, drain):
                const isFixtureInGlossy = (origR < 65 && origG < 65 && origB < 65);

                // Render tile ONLY on genuine floor: inside floor cutout and NOT on physical objects/fixtures
                if (isFloorCutout && !isObjectInCuttB && !isFixtureInGlossy) {
                    rawFloorMask[i] = 255;     // R = Floor
                    rawFloorMask[i + 1] = 0;   // G = Wall
                    rawFloorMask[i + 2] = 0;
                    rawFloorMask[i + 3] = 255;
                } else {
                    rawFloorMask[i] = 0;
                    rawFloorMask[i + 1] = 0;
                    rawFloorMask[i + 2] = 0;
                    rawFloorMask[i + 3] = 255;
                }
            }

            const erodedFloorMask = erodeMask1px(rawFloorMask, faceWB, faceHB);
            for (let i = 0; i < floorData.length; i++) {
                floorData[i] = erodedFloorMask[i];
            }
            floorMaskCtx.putImageData(floorImgData, 0, 0);

            const maskFaces = {
                front: frontMask,
                back: backMask,
                right: rightMask,
                left: leftMask,
                top: topMask,
                floor: floorMaskCanvas,
            };

            const maskTexture = convertCubeMapToEquirectangular(maskFaces, false, true);
            maskTexture.colorSpace = THREE.NoColorSpace;
            maskTexture.generateMipmaps = false;
            maskTexture.minFilter = THREE.LinearFilter;
            maskTexture.magFilter = THREE.LinearFilter;
            maskTexture.wrapS = THREE.RepeatWrapping;
            maskTexture.wrapT = THREE.ClampToEdgeWrapping;
            maskTexture.needsUpdate = true;

            textureCache.set(baseUrl, { texture: originalTexture, maskTexture });
            textureCache.set(baseDir, { texture: originalTexture, maskTexture });
            console.log(`[360 Panorama] Original room photo and floor/wall mask textures ready for bathroom: ${baseDir}!`);
            if (onSuccess) onSuccess(originalTexture, baseUrl, maskTexture);
        } catch (err) {
            console.warn(`Failed to convert bathroom panorama for ${baseDir}:`, err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const onImgError = (source) => {
        console.warn(`Failed to load bathroom image: ${source} from ${baseDir}`);
        if (!hasHandledError) {
            hasHandledError = true;
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const loadSingleImage = (candidateList, onDone, onFail) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        let idx = 0;
        const tryNext = () => {
            if (idx >= candidateList.length) {
                console.warn(`[360 Panorama] All candidates failed for bathroom:`, candidateList);
                if (onFail) onFail();
                return;
            }
            img.src = candidateList[idx++];
        };
        img.onload = () => onDone(img);
        img.onerror = () => tryNext();
        tryNext();
        return img;
    };

    loadSingleImage(candidates.glossyA, (img) => { imgA = img; onImageLoad(); }, () => onImgError("glossy_A"));
    loadSingleImage(candidates.cuttA, (img) => { imgCutA = img; onImageLoad(); }, () => onImgError("cutt_A"));
    loadSingleImage(candidates.glossyB, (img) => { imgB = img; onImageLoad(); }, () => onImgError("glossy_B"));
    loadSingleImage(candidates.detect, (img) => { imgDetect = img; onImageLoad(); }, () => onImgError("detect_floor_wall"));
    loadSingleImage(candidates.cuttB, (img) => { imgCuttB = img; onImageLoad(); }, () => onImgError("cutt_B"));
}

/**
 * Dedicated Equirectangular Synthesizer for Living Room 2
 * Resolves projection mismatch and eliminates duplicate TVs, seams, and sliced floor benches:
 * - Forward cone (Screenshot 2): Renders authentic wide perspective master shot with TV, dark wood wall, sofa, and floor
 * - Right corridor (tu in [0.50, 1.0]): Renders doorway and coral wall to kitchen (Camera 2 TV is strictly excluded)
 * - Left corridor (tu in [0.0, 0.50]): Renders foyer and hallway to kitchen (Camera 4 sofa is strictly excluded)
 * - Floor nadir: Samples clean marble floor area [0.22, 0.72], strictly excluding the sliced wooden bench margin
 * - Ceiling zenith: Smooth ambient ceiling with seamless edge blending
 */
function buildLivingRoom2Equirectangular(faces, maskFaces, maxAnisotropy = 16) {
    const sampleImg = faces.front || faces.right;
    const faceW = sampleImg ? sampleImg.width : 1024;
    const targetWidth = Math.min(4096, Math.max(2048, faceW * 2));
    const targetHeight = Math.round(targetWidth / 2);

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = targetWidth;
    colorCanvas.height = targetHeight;
    const colorCtx = colorCanvas.getContext("2d");

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = targetWidth;
    maskCanvas.height = targetHeight;
    const maskCtx = maskCanvas.getContext("2d");

    const getFaceData = (cv) => {
        if (!cv) return null;
        const c = cv.getContext("2d");
        return {
            data: c.getImageData(0, 0, cv.width, cv.height).data,
            width: cv.width,
            height: cv.height,
        };
    };

    const frontData = getFaceData(faces.front);
    const rightData = getFaceData(faces.right);
    const backData = getFaceData(faces.back);
    const leftData = getFaceData(faces.left);
    const topData = getFaceData(faces.top);
    const floorData = getFaceData(faces.floor);

    const frontMaskData = getFaceData(maskFaces.front);
    const rightMaskData = getFaceData(maskFaces.right);
    const backMaskData = getFaceData(maskFaces.back);
    const leftMaskData = getFaceData(maskFaces.left);
    const topMaskData = getFaceData(maskFaces.top);
    const floorMaskData = getFaceData(maskFaces.floor);

    const outColorData = colorCtx.createImageData(targetWidth, targetHeight);
    const outMaskData = maskCtx.createImageData(targetWidth, targetHeight);
    const outC = outColorData.data;
    const outM = outMaskData.data;

    const sampleFaceInto = (f, u, v, dest, destIdx) => {
        if (!f) {
            dest[destIdx] = 0;
            dest[destIdx + 1] = 0;
            dest[destIdx + 2] = 0;
            dest[destIdx + 3] = 255;
            return;
        }
        const cu = u < 0 ? 0 : u > 1 ? 1 : u;
        const cv = v < 0 ? 0 : v > 1 ? 1 : v;
        const w = f.width;
        const h = f.height;
        const x = cu * (w - 1);
        const y = cv * (h - 1);
        const x1 = x | 0;
        const y1 = y | 0;
        const x2 = x1 < w - 1 ? x1 + 1 : x1;
        const y2 = y1 < h - 1 ? y1 + 1 : y1;
        const dx = x - x1;
        const dy = y - y1;
        const idx11 = (y1 * w + x1) << 2;
        const idx21 = (y1 * w + x2) << 2;
        const idx12 = (y2 * w + x1) << 2;
        const idx22 = (y2 * w + x2) << 2;
        const w11 = (1 - dx) * (1 - dy);
        const w21 = dx * (1 - dy);
        const w12 = (1 - dx) * dy;
        const w22 = dx * dy;
        const d = f.data;
        dest[destIdx] = (w11 * d[idx11] + w21 * d[idx21] + w12 * d[idx12] + w22 * d[idx22]) | 0;
        dest[destIdx + 1] = (w11 * d[idx11 + 1] + w21 * d[idx21 + 1] + w12 * d[idx12 + 1] + w22 * d[idx22 + 1]) | 0;
        dest[destIdx + 2] = (w11 * d[idx11 + 2] + w21 * d[idx21 + 2] + w12 * d[idx12 + 2] + w22 * d[idx22 + 2]) | 0;
        dest[destIdx + 3] = 255;
    };

    const blendFaceInto = (f, u, v, dest, destIdx, alpha) => {
        if (!f || alpha <= 0) return;
        const cu = u < 0 ? 0 : u > 1 ? 1 : u;
        const cv = v < 0 ? 0 : v > 1 ? 1 : v;
        const w = f.width;
        const h = f.height;
        const x = cu * (w - 1);
        const y = cv * (h - 1);
        const x1 = x | 0;
        const y1 = y | 0;
        const x2 = x1 < w - 1 ? x1 + 1 : x1;
        const y2 = y1 < h - 1 ? y1 + 1 : y1;
        const dx = x - x1;
        const dy = y - y1;
        const idx11 = (y1 * w + x1) << 2;
        const idx21 = (y1 * w + x2) << 2;
        const idx12 = (y2 * w + x1) << 2;
        const idx22 = (y2 * w + x2) << 2;
        const w11 = (1 - dx) * (1 - dy);
        const w21 = dx * (1 - dy);
        const w12 = (1 - dx) * dy;
        const w22 = dx * dy;
        const d = f.data;
        const r = (w11 * d[idx11] + w21 * d[idx21] + w12 * d[idx12] + w22 * d[idx22]);
        const g = (w11 * d[idx11 + 1] + w21 * d[idx21 + 1] + w12 * d[idx12 + 1] + w22 * d[idx22 + 1]);
        const b = (w11 * d[idx11 + 2] + w21 * d[idx21 + 2] + w12 * d[idx12 + 2] + w22 * d[idx22 + 2]);
        const clampedA = Math.max(0, Math.min(1, alpha));
        const invA = 1 - clampedA;
        dest[destIdx] = (dest[destIdx] * invA + r * clampedA) | 0;
        dest[destIdx + 1] = (dest[destIdx + 1] * invA + g * clampedA) | 0;
        dest[destIdx + 2] = (dest[destIdx + 2] * invA + b * clampedA) | 0;
    };

    const cosTheta = new Float32Array(targetWidth);
    const sinTheta = new Float32Array(targetWidth);
    for (let x = 0; x < targetWidth; x++) {
        const u = x / targetWidth;
        const theta = (u - 0.5) * 2 * Math.PI;
        cosTheta[x] = Math.cos(theta);
        sinTheta[x] = Math.sin(theta);
    }

    // Master wide-perspective field of view for Screenshot 2 (16:9 aspect ratio, ~93.4° HFOV)
    const tanX = 1.06;
    const tanY = tanX / (16 / 9);

    let outIdx = 0;
    for (let y = 0; y < targetHeight; y++) {
        const v = y / targetHeight;
        const lat = (0.5 - v) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        const ry = sinLat;

        for (let x = 0; x < targetWidth; x++) {
            const rx = cosLat * sinTheta[x];
            const rz = cosLat * cosTheta[x];

            if (ry > 0.60) {
                // 1. CEILING ZENITH (+Y)
                const cx = 0.5 + 0.5 * (rx / ry);
                const cy = 0.5 + 0.5 * (rz / ry);
                sampleFaceInto(topData, cx, cy, outC, outIdx);
                outM[outIdx] = 0;
                outM[outIdx + 1] = 0;
                outM[outIdx + 2] = 0;
                outM[outIdx + 3] = 255;
            } else if (ry < -0.60) {
                // 2. FLOOR NADIR (-Y): Sample clean marble floor, strictly excluding sliced bench on right margin
                const absY = Math.abs(ry);
                const fx = 0.5 + 0.5 * (rx / absY);
                const fy = 0.5 - 0.5 * (rz / absY);
                const fxSafe = 0.22 + 0.50 * Math.max(0, Math.min(1, fx));
                const fySafe = Math.max(0, Math.min(1, fy));
                sampleFaceInto(floorData, fxSafe, fySafe, outC, outIdx);
                outM[outIdx] = 255; // Channel R = Floor
                outM[outIdx + 1] = 0;
                outM[outIdx + 2] = 0;
                outM[outIdx + 3] = 255;
            } else if (rz > 0) {
                // 3. FORWARD PERSPECTIVE CONE (Screenshot 2 Master View)
                const px = (rx / rz) / tanX;
                const py = (ry / rz) / tanY;
                const fu = 0.5 + 0.5 * px;
                const fv = 0.5 - 0.5 * py;

                if (fu >= 0.0 && fu <= 1.0 && fv >= 0.0 && fv <= 1.0) {
                    sampleFaceInto(frontData, fu, fv, outC, outIdx);
                    sampleFaceInto(frontMaskData, fu, fv, outM, outIdx);

                    // Smooth blend with ceiling at top boundary
                    if (fv < 0.08) {
                        const alpha = (0.08 - fv) / 0.08;
                        const cx = 0.5 + 0.5 * (rx / Math.max(0.01, ry));
                        const cy = 0.5 + 0.5 * (rz / Math.max(0.01, ry));
                        blendFaceInto(topData, cx, cy, outC, outIdx, alpha);
                        outM[outIdx] = (outM[outIdx] * (1 - alpha)) | 0;
                        outM[outIdx + 1] = (outM[outIdx + 1] * (1 - alpha)) | 0;
                    }
                    // Smooth blend with marble floor at bottom boundary
                    else if (fv > 0.92) {
                        const alpha = (fv - 0.92) / 0.08;
                        const absY = Math.max(0.01, Math.abs(ry));
                        const fx = 0.5 + 0.5 * (rx / absY);
                        const fy = 0.5 - 0.5 * (rz / absY);
                        const fxSafe = 0.22 + 0.50 * Math.max(0, Math.min(1, fx));
                        blendFaceInto(floorData, fxSafe, Math.max(0, Math.min(1, fy)), outC, outIdx, alpha);
                    }
                } else if (px > 1.0) {
                    // Right past master view towards kitchen entrance (rx > 0)
                    // Sample Camera 2 doorway/accent region (tu in [0.50, 1.0]), NEVER duplicate TV!
                    const tx = -rz / Math.max(0.001, rx);
                    const ty = ry / Math.max(0.001, rx);
                    const rawTu = 0.5 + 0.5 * (tx / tanX);
                    const tuSafe = 0.50 + 0.50 * Math.max(0, Math.min(1, rawTu));
                    const tv = 0.5 - 0.5 * (ty / tanY);
                    sampleFaceInto(rightData, tuSafe, tv, outC, outIdx);
                    sampleFaceInto(rightMaskData, tuSafe, tv, outM, outIdx);
                } else if (px < -1.0) {
                    // Left past master view towards hallway (rx < 0)
                    // Sample Camera 4 foyer region (tu in [0.0, 0.50]), NEVER duplicate sofa!
                    const tx = rz / Math.max(0.001, Math.abs(rx));
                    const ty = ry / Math.max(0.001, Math.abs(rx));
                    const rawTu = 0.5 + 0.5 * (tx / tanX);
                    const tuSafe = 0.50 * Math.max(0, Math.min(1, rawTu));
                    const tv = 0.5 - 0.5 * (ty / tanY);
                    sampleFaceInto(leftData, tuSafe, tv, outC, outIdx);
                    sampleFaceInto(leftMaskData, tuSafe, tv, outM, outIdx);
                } else {
                    if (py > 1.0) {
                        const cx = 0.5 + 0.5 * (rx / Math.max(0.01, ry));
                        const cy = 0.5 + 0.5 * (rz / Math.max(0.01, ry));
                        sampleFaceInto(topData, cx, cy, outC, outIdx);
                        outM[outIdx] = 0;
                        outM[outIdx + 1] = 0;
                        outM[outIdx + 2] = 0;
                        outM[outIdx + 3] = 255;
                    } else {
                        const absY = Math.max(0.01, Math.abs(ry));
                        const fx = 0.5 + 0.5 * (rx / absY);
                        const fy = 0.5 - 0.5 * (rz / absY);
                        const fxSafe = 0.22 + 0.50 * Math.max(0, Math.min(1, fx));
                        sampleFaceInto(floorData, fxSafe, Math.max(0, Math.min(1, fy)), outC, outIdx);
                        outM[outIdx] = 255;
                        outM[outIdx + 1] = 0;
                        outM[outIdx + 2] = 0;
                        outM[outIdx + 3] = 255;
                    }
                }
            } else {
                // 4. BACKWARD VIEW (Kitchen / Dining)
                const absZ = Math.abs(rz);
                const absX = Math.abs(rx);

                if (absZ >= absX) {
                    const tx = -rx / Math.max(0.001, absZ);
                    const ty = ry / Math.max(0.001, absZ);
                    const tu = 0.5 + 0.5 * (tx / tanX);
                    const tv = 0.5 - 0.5 * (ty / tanY);
                    sampleFaceInto(backData, tu, tv, outC, outIdx);
                    sampleFaceInto(backMaskData, tu, tv, outM, outIdx);
                } else if (rx > 0) {
                    const tx = -rz / Math.max(0.001, rx);
                    const ty = ry / Math.max(0.001, rx);
                    const rawTu = 0.5 + 0.5 * (tx / tanX);
                    const tuSafe = 0.50 + 0.50 * Math.max(0, Math.min(1, rawTu));
                    const tv = 0.5 - 0.5 * (ty / tanY);
                    sampleFaceInto(rightData, tuSafe, tv, outC, outIdx);
                    sampleFaceInto(rightMaskData, tuSafe, tv, outM, outIdx);
                } else {
                    const tx = rz / Math.max(0.001, absX);
                    const ty = ry / Math.max(0.001, absX);
                    const rawTu = 0.5 + 0.5 * (tx / tanX);
                    const tuSafe = 0.50 * Math.max(0, Math.min(1, rawTu));
                    const tv = 0.5 - 0.5 * (ty / tanY);
                    sampleFaceInto(leftData, tuSafe, tv, outC, outIdx);
                    sampleFaceInto(leftMaskData, tuSafe, tv, outM, outIdx);
                }
            }

            outIdx += 4;
        }
    }

    colorCtx.putImageData(outColorData, 0, 0);
    maskCtx.putImageData(outMaskData, 0, 0);

    const originalTexture = new THREE.CanvasTexture(colorCanvas);
    originalTexture.colorSpace = THREE.LinearSRGBColorSpace;
    optimizePanoramaTexture(originalTexture, maxAnisotropy);

    const maskTexture = new THREE.CanvasTexture(maskCanvas);
    maskTexture.colorSpace = THREE.NoColorSpace;
    maskTexture.generateMipmaps = false;
    maskTexture.minFilter = THREE.LinearFilter;
    maskTexture.magFilter = THREE.LinearFilter;
    maskTexture.wrapS = THREE.RepeatWrapping;
    maskTexture.wrapT = THREE.ClampToEdgeWrapping;
    maskTexture.needsUpdate = true;

    return { originalTexture, maskTexture };
}

/**
 * Dynamically loads and slices Living Room 2 3D multi-atlas:
 * - image_1.jpg: 4 cubemap vertical wall faces (rotated 180)
 * - image_1_mask.jpg: 4 cubemap vertical cutout masks
 * - image_2.jpg: Ceiling zenith (top half) & Floor nadir (bottom half)
 * - image_2_mask.jpg / image_detect_floor.png: Floor nadir cutout mask
 * - detect_floor_wall.jpg: Semantic floor and wall segmentations
 * Converts both into synchronized 360 equirectangular original & mask textures
 */
export function loadNewLivingRoom2Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    textureCache.delete(baseUrl);
    const baseDir = (typeof baseUrl === "string" && baseUrl.trim() && !baseUrl.match(/\.(png|jpe?g|webp)$/i) && baseUrl.startsWith("/"))
        ? baseUrl.replace(/\/+$/, "")
        : "/panaroma/living_room/living_2";

    const candidates = {
        img1: [
            `${baseDir}/image_1.jpg`,
            "/panaroma/living_room/living_2/image_1.jpg",
            `${baseDir}/image_1.png`,
            "/panaroma/living_room/living_2/image_1.png",
        ],
        imgCut1: [
            `${baseDir}/image_1_mask.jpg`,
            "/panaroma/living_room/living_2/image_1_mask.jpg",
            `${baseDir}/image_1_mask.png`,
            "/panaroma/living_room/living_2/image_1_mask.png",
        ],
        img2: [
            `${baseDir}/image_2.jpg`,
            "/panaroma/living_room/living_2/image_2.jpg",
            `${baseDir}/image_2.png`,
            "/panaroma/living_room/living_2/image_2.png",
        ],
        imgCut2: [
            `${baseDir}/image_2_mask.jpg`,
            "/panaroma/living_room/living_2/image_2_mask.jpg",
            `${baseDir}/image_detect_floor.png`,
            "/panaroma/living_room/living_2/image_detect_floor.png",
            `${baseDir}/image_2_mask.png`,
            "/panaroma/living_room/living_2/image_2_mask.png",
        ],
        detect: [
            `${baseDir}/detect_floor_wall.jpg`,
            "/panaroma/living_room/living_2/detect_floor_wall.jpg",
            `${baseDir}/detect_floor_wall.png`,
            "/panaroma/living_room/living_2/detect_floor_wall.png",
        ],
    };

    console.log(`[360 Panorama] Loading Living Room 2 assets dynamically from ${baseDir}...`);

    let img1 = null;
    let imgCut1 = null;
    let img2 = null;
    let imgCut2 = null;
    let imgDetect = null;

    let loadedCount = 0;
    const totalRequired = 5;
    let hasHandledError = false;

    const onImageLoad = () => {
        loadedCount++;
        if (loadedCount < totalRequired) return;

        try {
            const w1 = img1.naturalWidth || img1.width;
            const h1 = img1.naturalHeight || img1.height;
            const faceW = Math.floor(w1 / 2);
            const faceH = Math.floor(h1 / 2);

            const w2 = img2.naturalWidth || img2.width;
            const h2 = img2.naturalHeight || img2.height;

            const extractRotate180 = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(targetW, targetH);
                ctx.rotate(Math.PI);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            const extractIdentity = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                return c;
            };

            // 1. EXTRACT authentic original room photo faces directly from image_1.jpg:
            // Quadrants (when rotated 180°):
            // (0, 0) = Left (Sofa wall with painting)
            // (faceW, 0) = Back (Kitchen counter)
            // (0, faceH) = Right (TV wall)
            // (faceW, faceH) = Front (Dark wood slatted wall)
            const front = extractRotate180(img1, faceW, faceH, faceW, faceH, faceW, faceH);
            const right = extractRotate180(img1, 0, faceH, faceW, faceH, faceW, faceH);
            const back = extractRotate180(img1, faceW, 0, faceW, faceH, faceW, faceH);
            const left = extractRotate180(img1, 0, 0, faceW, faceH, faceW, faceH);

            const wCut1 = imgCut1.naturalWidth || imgCut1.width;
            const hCut1 = imgCut1.naturalHeight || imgCut1.height;
            const faceCutW = Math.floor(wCut1 / 2);
            const faceCutH = Math.floor(hCut1 / 2);

            // Extract cutout faces upright from image_1_mask.jpg:
            // (0, 0) = TV wall cutout -> rightCut
            // (faceCutW, 0) = Kitchen counter cutout -> backCut
            // (0, faceCutH) = Sofa wall cutout -> leftCut
            // (faceCutW, faceCutH) = Dark wood wall cutout -> frontCut
            const frontCut = extractRotate180(imgCut1, faceCutW, faceCutH, faceCutW, faceCutH, faceW, faceH);
            const rightCut = extractRotate180(imgCut1, 0, 0, faceCutW, faceCutH, faceW, faceH);
            const backCut = extractRotate180(imgCut1, faceCutW, 0, faceCutW, faceCutH, faceW, faceH);
            const leftCut = extractRotate180(imgCut1, 0, faceCutH, faceCutW, faceCutH, faceW, faceH);

            // Morphological 1px Mask Erosion to eliminate bleeding on furniture contours
            const erodeMask1px = (srcData, w, h) => {
                const outData = new Uint8ClampedArray(srcData);
                for (let y = 1; y < h - 1; y++) {
                    const row = y * w;
                    for (let x = 1; x < w - 1; x++) {
                        const idx = (row + x) << 2;
                        const isW = srcData[idx + 1];
                        const isF = srcData[idx];
                        if (isW > 0) {
                            const leftG = srcData[((row + x - 1) << 2) + 1];
                            const rightG = srcData[((row + x + 1) << 2) + 1];
                            const upG = srcData[(((y - 1) * w + x) << 2) + 1];
                            const downG = srcData[(((y + 1) * w + x) << 2) + 1];
                            if (leftG === 0 || rightG === 0 || upG === 0 || downG === 0) {
                                outData[idx + 1] = 0;
                                outData[idx + 2] = 0;
                            }
                        }
                        if (isF > 0) {
                            const leftR = srcData[(row + x - 1) << 2];
                            const rightR = srcData[(row + x + 1) << 2];
                            const upR = srcData[((y - 1) * w + x) << 2];
                            const downR = srcData[((y + 1) * w + x) << 2];
                            if (leftR === 0 || rightR === 0 || upR === 0 || downR === 0) {
                                outData[idx] = 0;
                            }
                        }
                    }
                }
                return outData;
            };

            // Extract Ceiling Zenith (top half) & Floor Nadir (bottom half) from image_2.jpg:
            const halfH2 = Math.floor(h2 / 2);
            const top = extractIdentity(img2, 0, 0, w2, halfH2, faceW, faceH);
            const floor = extractIdentity(img2, 0, halfH2, w2, halfH2, faceW, faceH);

            const glossyFaces = { front, back, right, left, top, floor };

            // 2. EXTRACT SEMANTIC FLOOR & WALL MASKS COMBINING detect_floor_wall.jpg & masks
            const dW = imgDetect.naturalWidth || imgDetect.width;
            const dH = imgDetect.naturalHeight || imgDetect.height;
            const faceDW = Math.floor(dW / 2);
            const faceDH = Math.floor(dH / 2);

            const createSemanticMaskFace = (detectImg, sx, sy, sw, sh, targetW, targetH, origFaceCanvas, cuttFaceCanvas) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(detectImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
                const detectImgData = ctx.getImageData(0, 0, targetW, targetH);
                const detectData = detectImgData.data;

                const origCtx = origFaceCanvas.getContext("2d");
                const origData = origCtx.getImageData(0, 0, targetW, targetH).data;

                let cuttData = null;
                if (cuttFaceCanvas) {
                    const cCtx = cuttFaceCanvas.getContext("2d");
                    cuttData = cCtx.getImageData(0, 0, targetW, targetH).data;
                }

                const rawMask = new Uint8ClampedArray(detectData.length);

                for (let i = 0; i < detectData.length; i += 4) {
                    const origR = origData[i];
                    const origG = origData[i + 1];
                    const origB = origData[i + 2];

                    const detR = detectData[i];
                    const detG = detectData[i + 1];
                    const detB = detectData[i + 2];

                    // Check if untouched photo in detect_floor_wall.jpg
                    const detDiff = Math.abs(detR - origR) + Math.abs(detG - origG) + Math.abs(detB - origB);
                    const isUntouchedPhoto = detDiff < 26;

                    // Check if object in image_1_mask.jpg
                    let isObjectInCutt = false;
                    let isCutoutPlace = true;
                    if (cuttData) {
                        const ca = cuttData[i + 3];
                        const cr = cuttData[i];
                        const cg = cuttData[i + 1];
                        const cb = cuttData[i + 2];
                        const isFlatWhite = (cr >= 240 && cg >= 240 && cb >= 240);
                        const isFlatBlack = (cr <= 35 && cg <= 35 && cb <= 35);
                        const isTransparent = ca < 128;
                        isCutoutPlace = isTransparent || isFlatWhite || isFlatBlack;

                        const cuttDiff = Math.abs(cr - origR) + Math.abs(cg - origG) + Math.abs(cb - origB);
                        isObjectInCutt = (!isCutoutPlace) || (cuttDiff < 22 && !isFlatWhite);
                    }

                    let isFloor = 0;
                    let isWall = 0;
                    let wallColorVal = 0;

                    if (!isUntouchedPhoto && !isObjectInCutt && isCutoutPlace) {
                        // 1. FLOOR: Royal Blue in detect_floor_wall.jpg
                        if (detB >= 130 && (detB - detR) >= 40 && (detB - detG) >= 30) {
                            isFloor = 255;
                        }
                        // 2. GREEN WALL: Sofa feature wall behind painting & patio surround
                        else if (detG >= 135 && (detG - detR) >= 35 && (detG - detB) >= 35 && detR <= 140) {
                            isWall = 255;
                            wallColorVal = 180; // 3 = Green Wall
                        }
                        // 3. SKY-BLUE WALL: TV wall left accent
                        else if (detB >= 150 && detG >= 120 && detR <= 140 && (detB - detR) >= 45) {
                            isWall = 255;
                            wallColorVal = 120; // 2 = Sky-Blue Wall
                        }
                        // 4. ORANGE / CORAL / RED WALL: TV wall right accent, kitchen side wall, backsplash
                        else if (detR >= 140 && (detR - detG) >= 35 && detG <= 140) {
                            isWall = 255;
                            wallColorVal = 60; // 1 = Orange Wall
                        }
                        // 5. MAGENTA / ACCENT WALL: Back kitchen wall
                        else if (detR >= 130 && detB >= 95 && (detR - detG) >= 30 && (detB - detG) >= 15) {
                            isWall = 255;
                            wallColorVal = 60; // Orange / Accent Wall
                        }
                    }

                    rawMask[i] = isFloor;          // Channel R = Floor Mask
                    rawMask[i + 1] = isWall;       // Channel G = Wall Mask
                    rawMask[i + 2] = wallColorVal; // Channel B = Wall Color ID
                    rawMask[i + 3] = 255;
                }

                const finalMask = erodeMask1px(rawMask, targetW, targetH);
                for (let i = 0; i < detectData.length; i++) {
                    detectData[i] = finalMask[i];
                }

                ctx.putImageData(detectImgData, 0, 0);
                return c;
            };

            // In detect_floor_wall.jpg (right-side up):
            // (0, 0) = Front (Dark wood wall)
            // (faceDW, 0) = Left (Sofa wall)
            // (0, faceDH) = Back (Kitchen counter)
            // (faceDW, faceDH) = Right (TV wall)
            const frontMask = createSemanticMaskFace(imgDetect, 0, 0, faceDW, faceDH, faceW, faceH, front, frontCut);
            const leftMask = createSemanticMaskFace(imgDetect, faceDW, 0, faceDW, faceDH, faceW, faceH, left, leftCut);
            const backMask = createSemanticMaskFace(imgDetect, 0, faceDH, faceDW, faceDH, faceW, faceH, back, backCut);
            const rightMask = createSemanticMaskFace(imgDetect, faceDW, faceDH, faceDW, faceDH, faceW, faceH, right, rightCut);

            // Ceiling zenith has no floor or wall tiles
            const topMask = document.createElement("canvas");
            topMask.width = faceW;
            topMask.height = faceH;
            const topCtx = topMask.getContext("2d");
            topCtx.fillStyle = "rgb(0, 0, 0)";
            topCtx.fillRect(0, 0, faceW, faceH);

            // Floor nadir mask from image_2_mask.jpg (or image_detect_floor.png):
            const wCut2 = imgCut2.naturalWidth || imgCut2.width;
            const hCut2 = imgCut2.naturalHeight || imgCut2.height;
            const halfHCut2 = Math.floor(hCut2 / 2);

            const floorMaskCanvas = document.createElement("canvas");
            floorMaskCanvas.width = faceW;
            floorMaskCanvas.height = faceH;
            const floorMaskCtx = floorMaskCanvas.getContext("2d");
            floorMaskCtx.drawImage(imgCut2, 0, halfHCut2, wCut2, halfHCut2, 0, 0, faceW, faceH);
            const floorImgData = floorMaskCtx.getImageData(0, 0, faceW, faceH);
            const floorData = floorImgData.data;

            const origFloorCtx = floor.getContext("2d");
            const origFloorData = origFloorCtx.getImageData(0, 0, faceW, faceH).data;

            const rawFloorMask = new Uint8ClampedArray(floorData.length);

            for (let i = 0; i < floorData.length; i += 4) {
                const a = floorData[i + 3];
                const r = floorData[i];
                const g = floorData[i + 1];
                const b = floorData[i + 2];

                const origR = origFloorData[i];
                const origG = origFloorData[i + 1];
                const origB = origFloorData[i + 2];

                const diffOrig = Math.abs(r - origR) + Math.abs(g - origG) + Math.abs(b - origB);
                const isCarpetOrTableObject = diffOrig < 22;

                const isFlatBlack = r <= 45 && g <= 45 && b <= 45;
                const isFlatWhite = r >= 240 && g >= 240 && b >= 240;
                const isPurpleBlueFloor = b >= 115 && r >= 70 && g <= 115;
                const isFloorCutout = (isFlatBlack || isFlatWhite || isPurpleBlueFloor || a < 128);

                if (isFloorCutout && !isCarpetOrTableObject) {
                    rawFloorMask[i] = 255;     // Channel R = Floor
                    rawFloorMask[i + 1] = 0;   // Channel G = Wall
                    rawFloorMask[i + 2] = 0;   // Channel B = 0
                    rawFloorMask[i + 3] = 255;
                } else {
                    rawFloorMask[i] = 0;
                    rawFloorMask[i + 1] = 0;
                    rawFloorMask[i + 2] = 0;
                    rawFloorMask[i + 3] = 255;
                }
            }

            const erodedFloorMask = erodeMask1px(rawFloorMask, faceW, faceH);
            for (let i = 0; i < floorData.length; i++) {
                floorData[i] = erodedFloorMask[i];
            }
            floorMaskCtx.putImageData(floorImgData, 0, 0);

            const maskFaces = {
                front: frontMask,
                back: backMask,
                right: rightMask,
                left: leftMask,
                top: topMask,
                floor: floorMaskCanvas,
            };

            const { originalTexture, maskTexture } = buildLivingRoom2Equirectangular(
                glossyFaces,
                maskFaces,
                maxAnisotropy
            );

            textureCache.set(baseUrl, { texture: originalTexture, maskTexture });
            textureCache.set("/panaroma/living_room/living_2", { texture: originalTexture, maskTexture });
            textureCache.set("living_2", { texture: originalTexture, maskTexture });
            console.log("[360 Panorama] Living Room 2 photorealistic original & semantic mask textures ready!");
            if (onSuccess) onSuccess(originalTexture, baseUrl, maskTexture);
        } catch (err) {
            console.warn("Failed to convert living room 2 panorama:", err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const onImgError = (source) => {
        console.warn(`Failed to load living_room_2 image: ${source}`);
        if (!hasHandledError) {
            hasHandledError = true;
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const loadSingleImage = (candidateList, onDone, onFail) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        let idx = 0;
        const tryNext = () => {
            if (idx >= candidateList.length) {
                console.warn(`[360 Panorama] All candidates failed for:`, candidateList);
                if (onFail) onFail();
                return;
            }
            img.src = candidateList[idx++];
        };
        img.onload = () => onDone(img);
        img.onerror = () => tryNext();
        tryNext();
        return img;
    };

    loadSingleImage(candidates.img1, (img) => { img1 = img; onImageLoad(); }, () => onImgError("image_1.jpg"));
    loadSingleImage(candidates.imgCut1, (img) => { imgCut1 = img; onImageLoad(); }, () => onImgError("image_1_mask.jpg"));
    loadSingleImage(candidates.img2, (img) => { img2 = img; onImageLoad(); }, () => onImgError("image_2.jpg"));
    loadSingleImage(candidates.imgCut2, (img) => { imgCut2 = img; onImageLoad(); }, () => onImgError("image_2_mask.jpg"));
    loadSingleImage(candidates.detect, (img) => { imgDetect = img; onImageLoad(); }, () => onImgError("detect_floor_wall.jpg"));
}

/**
 * Loads a panorama texture with candidate fallbacks and raw full-res HD settings
 */
export function loadPanoramaTexture(url, onSuccess, onError, maxAnisotropy = 16) {
    if (textureCache.has(url)) {
        const cached = textureCache.get(url);
        if (cached instanceof THREE.Texture) {
            optimizePanoramaTexture(cached, maxAnisotropy);
            if (onSuccess) onSuccess(cached, url, null);
            return cached;
        } else if (cached && cached.texture) {
            optimizePanoramaTexture(cached.texture, maxAnisotropy);
            if (cached.maskTexture) {
                cached.maskTexture.colorSpace = THREE.NoColorSpace;
                cached.maskTexture.generateMipmaps = false;
                cached.maskTexture.minFilter = THREE.LinearFilter;
                cached.maskTexture.magFilter = THREE.LinearFilter;
            }
            if (onSuccess) onSuccess(cached.texture, url, cached.maskTexture);
            return cached.texture;
        }
    }

    // Auto-detect bathroom 1 atlas path (e.g. /panaroma/bathroom/bathroom_1 or includes bathroom_1 or bathroom)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/bathroom/bathroom_1") ||
            url.includes("bathroom_1") ||
            url.includes("bathroom-1") ||
            url.includes("/bathroom/")
        )
    ) {
        loadBathroom1Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect bedroom 1 atlas path (e.g. /panaroma/bedroom/bedroom_1 or includes bedroom_1 or bedroom)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/bedroom/bedroom_1") ||
            url.includes("bedroom_1") ||
            url.includes("bedroom-1") ||
            url.includes("/bedroom/")
        )
    ) {
        loadBedroom1Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect living room 2 atlas path (e.g. /panaroma/living_room/living_2 or includes living_2)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/living_room/living_2") ||
            url.includes("living_2") ||
            url.includes("living-room-2") ||
            url.includes("/living_2/")
        )
    ) {
        loadNewLivingRoom2Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect outdoor 1 atlas path (e.g. /panaroma/outdoor/outdoor_1 or includes outdoor_1 or outdoor)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/outdoor/outdoor_1") ||
            url.includes("outdoor_1") ||
            url.includes("outdoor-1") ||
            url.includes("/outdoor/")
        )
    ) {
        loadOutdoor1Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect kitchen 1 atlas path (e.g. /panaroma/kitchen/kitchen_1 or includes kitchen_1 or kitchen)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/kitchen/kitchen_1") ||
            url.includes("kitchen_1") ||
            url.includes("kitchen-1") ||
            url.includes("/kitchen/")
        )
    ) {
        loadKitchen1Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect living room 1 atlas path (e.g. /panaroma/living_room/living_1 or includes living_1)
    if (
        typeof url === "string" && (
            url.includes("/panaroma/living_room/living_1") ||
            url.includes("living_1") ||
            url.includes("/new/living_room_1") ||
            url.includes("/new/")
        )
    ) {
        loadNewLivingRoom1Panorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    // Auto-detect cubemap directory paths (e.g. /cube/livingroom-1)
    if (url.includes("/cube")) {
        loadCubeMapPanorama(url, onSuccess, onError, maxAnisotropy);
        return null;
    }

    const textureLoader = new THREE.TextureLoader();
    const candidates = getCandidatePanoramaUrls(url);

    const tryNext = (index) => {
        if (index >= candidates.length) {
            console.warn("All candidate panorama image paths failed. Using procedural fallback.");
            const fallback = createFallbackCanvasTexture();
            if (onError) onError(fallback);
            return;
        }

        const currentCandidateUrl = candidates[index];

        textureLoader.load(
            currentCandidateUrl,
            (texture) => {
                optimizePanoramaTexture(texture, maxAnisotropy);
                textureCache.set(url, texture);
                textureCache.set(currentCandidateUrl, texture);
                if (onSuccess) onSuccess(texture, currentCandidateUrl);
            },
            undefined,
            (err) => {
                console.warn(`Failed to load ${currentCandidateUrl}, trying candidate ${index + 1}...`);
                tryNext(index + 1);
            }
        );
    };

    tryNext(0);
}

/**
 * Preloads multiple 360 panorama URLs into memory cache
 */
export function preloadPanoramas(urls = []) {
    urls.forEach((url) => {
        if (!textureCache.has(url)) {
            loadPanoramaTexture(url);
        }
    });
}

/**
 * Dynamically loads and slices Outdoor 1 3D spatial multi-atlas:
 * - cutt_A (1).png: Full photorealistic outdoor scene (Gate, concrete wall, archway, car, garden, house, bricks)
 *     • Top-Right (faceW, 0) rotated 180 = Front Wall (+Z: Wooden gate, arch light, car, trees, patio) -> Matches Screenshot 1
 *     • Bottom-Left (0, faceH) rotated 180 = Right Wall (+X: Garden pathway, black bollard lights, car)
 *     • Top-Left (0, 0) rotated 180 = Back Wall (-Z: House entrance stone feature wall, warm sconces, steps)
 *     • Bottom-Right (faceW, faceH) rotated 180 = Left Wall (-X: Red brick pillar wall, climbing bamboo, pergola)
 * - cutt_B (1).png:
 *     • Left half (0, 0, faceWB, faceHB): Ceiling zenith (Pergola wooden beams & blue sky) -> TOP (+Y)
 *     • Right half: Floor nadir ground details
 * - detect_floor_wall.png (already upright):
 *     • Bottom-Left (0, faceDH): Front Wall Mask (Patio floor in dark blue #4350BE)
 *     • Top-Right (faceDW, 0): Right Wall Mask (Garden path patio floor)
 *     • Bottom-Right (faceDW, faceDH): Back Wall Mask (Terrace patio floor)
 *     • Top-Left (0, 0): Left Wall Mask (Brick perimeter ground)
 * - Floor nadir (-Y): Smooth photorealistic concrete patio matching Screenshot 1 foreground
 */
export function loadOutdoor1Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    textureCache.delete(baseUrl);
    const baseDir = (typeof baseUrl === "string" && baseUrl.trim() && !baseUrl.match(/\.(png|jpe?g|webp)$/i))
        ? baseUrl.replace(/\/+$/, "")
        : "/panaroma/outdoor/outdoor_1";

    const candidates = {
        cuttA: [
            `${baseDir}/cutt_A (1).png`,
            `${baseDir}/cutt_A.png`,
            "/panaroma/outdoor/outdoor_1/cutt_A (1).png",
            "/panaroma/outdoor/outdoor_1/cutt_A.png",
        ],
        cuttB: [
            `${baseDir}/cutt_B (1).png`,
            `${baseDir}/cutt_B.png`,
            "/panaroma/outdoor/outdoor_1/cutt_B (1).png",
            "/panaroma/outdoor/outdoor_1/cutt_B.png",
        ],
        detect: [
            `${baseDir}/detect_floor_wall.png`,
            `${baseDir}/detect_floor_wall.jpg`,
            "/panaroma/outdoor/outdoor_1/detect_floor_wall.png",
        ],
        glossyA: [
            `${baseDir}/glossy_A (1).png`,
            `${baseDir}/glossy_A.png`,
            "/panaroma/outdoor/outdoor_1/glossy_A (1).png",
            "/panaroma/outdoor/outdoor_1/glossy_A.png",
        ],
        glossyB: [
            `${baseDir}/glossy_B (1).png`,
            `${baseDir}/glossy_B.png`,
            "/panaroma/outdoor/outdoor_1/glossy_B (1).png",
            "/panaroma/outdoor/outdoor_1/glossy_B.png",
        ],
    };

    console.log(`[360 Panorama] Loading Outdoor 1 assets dynamically from ${baseDir}...`);

    let imgCutA = null;
    let imgCuttB = null;
    let imgDetect = null;
    let imgA = null;
    let imgB = null;

    let loadedCount = 0;
    const totalRequired = 5;
    let hasHandledError = false;

    const onImageLoad = () => {
        loadedCount++;
        if (loadedCount < totalRequired) return;

        try {
            // cutt_A contains the complete photorealistic 4-wall exterior scene
            const wCutA = imgCutA.naturalWidth || imgCutA.width;
            const hCutA = imgCutA.naturalHeight || imgCutA.height;
            const faceCutW = Math.floor(wCutA / 2);
            const faceCutH = Math.floor(hCutA / 2);
            const faceW = faceCutW;
            const faceH = faceCutH;

            // cutt_B contains the ceiling pergola/sky (left) and nadir details (right)
            const wCutB = imgCuttB.naturalWidth || imgCuttB.width;
            const hCutB = imgCuttB.naturalHeight || imgCuttB.height;
            const faceCutWB = Math.floor(wCutB / 2);
            const faceCutHB = hCutB;

            // glossy_B contains the nadir floor reflections (right)
            const wB = imgB ? (imgB.naturalWidth || imgB.width) : wCutB;
            const hB = imgB ? (imgB.naturalHeight || imgB.height) : hCutB;
            const faceWB = Math.floor(wB / 2);
            const faceHB = hB;

            const extractRotate180 = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(targetW, targetH);
                ctx.rotate(Math.PI);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            const extractIdentity = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                return c;
            };

            const extractFlipX = (img, sx, sy, sw, sh, targetW = sw, targetH = sh) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.save();
                ctx.translate(targetW, 0);
                ctx.scale(-1, 1);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
                ctx.restore();
                return c;
            };

            // 1. EXTRACT SEMANTIC WALL & FLOOR MASKS from detect_floor_wall.png (already upright):
            // - Bottom-Left (0, faceDH): Front Wall Mask (Gate face)
            // - Top-Right (faceDW, 0): Right Wall Mask (Garden path face)
            // - Bottom-Right (faceDW, faceDH): Back Wall Mask (House facade face)
            // - Top-Left (0, 0): Left Wall Mask (Brick perimeter face)
            const dW = imgDetect.naturalWidth || imgDetect.width;
            const dH = imgDetect.naturalHeight || imgDetect.height;
            const faceDW = Math.floor(dW / 2);
            const faceDH = Math.floor(dH / 2);

            const createOutdoorSemanticMaskFace = (detectImg, sx, sy, sw, sh, targetW, targetH, faceKey) => {
                const c = document.createElement("canvas");
                c.width = targetW;
                c.height = targetH;
                const ctx = c.getContext("2d");
                ctx.drawImage(detectImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
                const detectImgData = ctx.getImageData(0, 0, targetW, targetH);
                const detectData = detectImgData.data;

                const rawMask = new Uint8ClampedArray(detectData.length);

                for (let i = 0; i < detectData.length; i += 4) {
                    const detR = detectData[i];
                    const detG = detectData[i + 1];
                    const detB = detectData[i + 2];

                    let isFloor = 0;
                    let isWall = 0;
                    let wallColorVal = 0;

                    // 1. Dark Blue Floor: #4350BE (67, 80, 190) or #3b4fbf
                    const distFloor = Math.hypot(detR - 67, detG - 80, detB - 190);
                    // 2. Sky Blue Wall: #64A8E5 / #55a2f2 -> wallColorVal = 120 (id: 2, Main Wall)
                    const distSkyBlue = Math.hypot(detR - 100, detG - 168, detB - 229);
                    // 3. Green Wall: #76C971 / #66d066 -> wallColorVal = 180 (id: 3, Perimeter Wall)
                    const distGreen = Math.hypot(detR - 118, detG - 201, detB - 113);
                    // 4. Coral / Dark Rose: #D16D70 / #e06c6c -> wallColorVal = 60 (id: 1, Feature Wall)
                    const distCoral = Math.hypot(detR - 209, detG - 109, detB - 112);
                    // 5. Orange: #ff6300
                    const distOrange = Math.hypot(detR - 255, detG - 99, detB - 0);

                    const isFloorColor = (distFloor < 80) || ((detB > detR + 25) && (detB > detG + 20) && detB >= 120);

                    if (isFloorColor) {
                        isFloor = 255;
                    } else {
                        const minDist = Math.min(distSkyBlue, distGreen, distCoral, distOrange);
                        if (minDist < 75) {
                            if (minDist === distSkyBlue && (detB > detR + 20) && detG >= 115) {
                                isWall = 255;
                                wallColorVal = 120; // 2 = Main Wall (Sky-Blue)
                            } else if (minDist === distGreen && (detG > detR + 20) && (detG > detB + 20)) {
                                isWall = 255;
                                wallColorVal = 180; // 3 = Perimeter Wall (Green)
                            } else if (minDist === distCoral && (detR > detG + 20) && (detR > detB + 20)) {
                                isWall = 255;
                                wallColorVal = 60;  // 1 = Feature Wall (Coral / Orange)
                            } else if (minDist === distOrange && detR >= 180 && detB <= 70) {
                                isWall = 255;
                                wallColorVal = 240; // 4 = Orange Wall
                            }
                        }
                    }

                    rawMask[i] = isFloor;          // Channel R = Floor Mask
                    rawMask[i + 1] = isWall;       // Channel G = Wall Mask
                    rawMask[i + 2] = wallColorVal; // Channel B = Wall Color ID
                    rawMask[i + 3] = 255;
                }

                for (let i = 0; i < detectData.length; i++) {
                    detectData[i] = rawMask[i];
                }

                ctx.putImageData(detectImgData, 0, 0);
                return c;
            };

            const frontMask = createOutdoorSemanticMaskFace(imgDetect, 0, faceDH, faceDW, faceDH, faceW, faceH, "front");
            const rightMask = createOutdoorSemanticMaskFace(imgDetect, faceDW, 0, faceDW, faceDH, faceW, faceH, "right");
            const backMask = createOutdoorSemanticMaskFace(imgDetect, faceDW, faceDH, faceDW, faceDH, faceW, faceH, "back");
            const leftMask = createOutdoorSemanticMaskFace(imgDetect, 0, 0, faceDW, faceDH, faceW, faceH, "left");

            // Top face (ceiling/sky) has no floor or wall tiles
            const topMask = document.createElement("canvas");
            topMask.width = faceW;
            topMask.height = faceH;
            const topMaskCtx = topMask.getContext("2d");
            topMaskCtx.fillStyle = "rgb(0, 0, 0)";
            topMaskCtx.fillRect(0, 0, faceW, faceH);

            // Floor face (nadir) is 100% floor surface (Channel R = 255):
            const floorMaskCanvas = document.createElement("canvas");
            floorMaskCanvas.width = faceW;
            floorMaskCanvas.height = faceH;
            const floorMaskCtx = floorMaskCanvas.getContext("2d");
            floorMaskCtx.fillStyle = "rgb(255, 0, 0)";
            floorMaskCtx.fillRect(0, 0, faceW, faceH);

            // 2. EXTRACT GLOSSY FLOOR FACES from imgA (glossy_A (1).png) with horizontal flip to match 180-deg rotated cutt_A:
            const wA = imgA ? (imgA.naturalWidth || imgA.width) : faceW * 2;
            const hA = imgA ? (imgA.naturalHeight || imgA.height) : faceH * 2;
            const faceWA = Math.floor(wA / 2);
            const faceHA = Math.floor(hA / 2);

            const frontGlossy = imgA ? extractFlipX(imgA, faceWA, faceHA, faceWA, faceHA, faceW, faceH) : null;
            const backGlossy = imgA ? extractFlipX(imgA, 0, faceHA, faceWA, faceHA, faceW, faceH) : null;
            const leftGlossy = imgA ? extractFlipX(imgA, faceWA, 0, faceWA, faceHA, faceW, faceH) : null;
            const rightGlossy = imgA ? extractFlipX(imgA, 0, 0, faceWA, faceHA, faceW, faceH) : null;

            // 3. EXTRACT 4 CUTOUT OBJECT FACES from imgCutA (cutt_A (1).png) rotated 180 degrees upright:
            const frontCut = extractRotate180(imgCutA, faceCutW, 0, faceCutW, faceCutH, faceW, faceH);
            const rightCut = extractRotate180(imgCutA, 0, faceCutH, faceCutW, faceCutH, faceW, faceH);
            const backCut = extractRotate180(imgCutA, 0, 0, faceCutW, faceCutH, faceW, faceH);
            const leftCut = extractRotate180(imgCutA, faceCutW, faceCutH, faceCutW, faceCutH, faceW, faceH);

            // 4. MASTER COMPOSITOR:
            // Seamlessly composites authentic physical objects from cutt_A with photorealistic floor reflections
            // from glossy_A, cleanly erasing any anti-aliased white fringe/teeth along the wall baseline:
            const compositeOutdoorFace = (cutCanvas, glossyCanvas, maskCanvas) => {
                const w = cutCanvas.width;
                const h = cutCanvas.height;
                const outCv = document.createElement("canvas");
                outCv.width = w;
                outCv.height = h;
                const outCtx = outCv.getContext("2d");
                const outImg = outCtx.createImageData(w, h);
                const outData = outImg.data;

                const cCtx = cutCanvas.getContext("2d");
                const cd = cCtx.getImageData(0, 0, w, h).data;

                let gd = null;
                if (glossyCanvas) {
                    const gCtx = glossyCanvas.getContext("2d");
                    gd = gCtx.getImageData(0, 0, w, h).data;
                }

                let md = null;
                if (maskCanvas) {
                    const mCtx = maskCanvas.getContext("2d");
                    md = mCtx.getImageData(0, 0, w, h).data;
                }

                for (let i = 0; i < cd.length; i += 4) {
                    const ca = cd[i + 3];
                    const cr = cd[i];
                    const cg = cd[i + 1];
                    const cb = cd[i + 2];

                    const pixelIdx = i >> 2;
                    const pixelY = Math.floor(pixelIdx / w);
                    const isLower = pixelY >= Math.floor(h * 0.40);

                    // Floor and cutout fringe detection:
                    // In cutt_A, physical objects are dark/colored (black lamps, red brick, green bamboo).
                    // Floor cutout and anti-aliased white fringe has ca < 235 or cr, cg, cb >= 195.
                    const isMaskFloor = md && md[i] > 100;
                    const isCutoutFloor = (ca < 235) || (cr >= 195 && cg >= 195 && cb >= 195);
                    const isFloor = isLower && (isMaskFloor || isCutoutFloor);

                    if (isFloor) {
                        const ga = gd ? gd[i + 3] : 0;
                        const gr = gd ? gd[i] : 0;
                        const gg = gd ? gd[i + 1] : 0;
                        const gb = gd ? gd[i + 2] : 0;
                        const isGlossyValid = ga > 30 && !(gr >= 253 && gg >= 253 && gb >= 253);

                        // Seamless boundary matching: fade to base concrete (222, 222, 226) near the bottom edge
                        const distToBottom = h - 1 - pixelY;
                        const wallFade = Math.min(1.0, distToBottom / 48.0);
                        const wallWeight = isGlossyValid ? (0.35 * wallFade) : 0.0;

                        outData[i] = Math.round(222 * (1.0 - wallWeight) + gr * wallWeight);
                        outData[i + 1] = Math.round(222 * (1.0 - wallWeight) + gg * wallWeight);
                        outData[i + 2] = Math.round(226 * (1.0 - wallWeight) + gb * wallWeight);
                        outData[i + 3] = 255;
                    } else {
                        // Authentic physical objects and sky from cutt_A:
                        outData[i] = cr;
                        outData[i + 1] = cg;
                        outData[i + 2] = cb;
                        outData[i + 3] = 255;
                    }
                }
                outCtx.putImageData(outImg, 0, 0);
                return outCv;
            };

            const front = compositeOutdoorFace(frontCut, frontGlossy, frontMask);
            const right = compositeOutdoorFace(rightCut, rightGlossy, rightMask);
            const back = compositeOutdoorFace(backCut, backGlossy, backMask);
            const left = compositeOutdoorFace(leftCut, leftGlossy, leftMask);

            // 5. EXTRACT CEILING ZENITH (+Y) from imgCuttB (cutt_B (1).png) left half:
            const topCanvas = document.createElement("canvas");
            topCanvas.width = faceW;
            topCanvas.height = faceH;
            const topCtx = topCanvas.getContext("2d");
            topCtx.drawImage(imgCuttB, 0, 0, faceCutWB, faceCutHB, 0, 0, faceW, faceH);
            const topImg = topCtx.getImageData(0, 0, faceW, faceH);
            const topData = topImg.data;
            for (let i = 0; i < topData.length; i += 4) {
                if (topData[i + 3] < 30) {
                    topData[i] = 180;
                    topData[i + 1] = 205;
                    topData[i + 2] = 230;
                    topData[i + 3] = 255;
                } else {
                    topData[i + 3] = 255;
                }
            }
            topCtx.putImageData(topImg, 0, 0);
            const top = topCanvas;

            // 6. EXTRACT PATIO FLOOR NADIR (-Y) from imgB (glossy_B (1).png) with smooth edge feathering to eliminate the square:
            const floorCanvas = document.createElement("canvas");
            floorCanvas.width = faceW;
            floorCanvas.height = faceH;
            const flCtx = floorCanvas.getContext("2d");
            if (imgB) {
                flCtx.save();
                flCtx.translate(faceW, 0);
                flCtx.rotate(Math.PI / 2);
                flCtx.drawImage(imgB, faceWB, 0, faceWB, faceHB, 0, 0, faceH, faceW);
                flCtx.restore();
            }
            const flImg = flCtx.getImageData(0, 0, faceW, faceH);
            const flData = flImg.data;
            const edgeFadeDist = Math.floor(faceW * 0.28); // 28% edge feathering completely eliminates the cubemap square seam

            for (let y = 0; y < faceH; y++) {
                const distY = Math.min(y, faceH - 1 - y);
                for (let x = 0; x < faceW; x++) {
                    const idx = (y * faceW + x) << 2;
                    const distX = Math.min(x, faceW - 1 - x);
                    const distToEdge = Math.min(distX, distY);

                    let edgeFactor = Math.min(1.0, distToEdge / edgeFadeDist);
                    edgeFactor = edgeFactor * edgeFactor * (3.0 - 2.0 * edgeFactor);

                    const r = flData[idx];
                    const g = flData[idx + 1];
                    const b = flData[idx + 2];
                    const a = flData[idx + 3];

                    const isPhotoPixel = a > 30 && !(r >= 253 && g >= 253 && b >= 253);
                    const weight = isPhotoPixel ? (0.35 * edgeFactor) : 0.0;

                    // Blend seamlessly into base concrete patio (222, 222, 226):
                    flData[idx] = Math.round(222 * (1.0 - weight) + r * weight);
                    flData[idx + 1] = Math.round(222 * (1.0 - weight) + g * weight);
                    flData[idx + 2] = Math.round(226 * (1.0 - weight) + b * weight);
                    flData[idx + 3] = 255;
                }
            }
            flCtx.putImageData(flImg, 0, 0);
            const floor = floorCanvas;

            const glossyFaces = { front, back, right, left, top, floor };
            const originalTexture = convertCubeMapToEquirectangular(glossyFaces, false, false);
            optimizePanoramaTexture(originalTexture, maxAnisotropy);

            const maskFaces = {
                front: frontMask,
                back: backMask,
                right: rightMask,
                left: leftMask,
                top: topMask,
                floor: floorMaskCanvas,
            };

            const maskTexture = convertCubeMapToEquirectangular(maskFaces, false, true);
            maskTexture.colorSpace = THREE.NoColorSpace;
            maskTexture.generateMipmaps = false;
            maskTexture.minFilter = THREE.LinearFilter;
            maskTexture.magFilter = THREE.LinearFilter;
            maskTexture.wrapS = THREE.RepeatWrapping;
            maskTexture.wrapT = THREE.ClampToEdgeWrapping;
            maskTexture.needsUpdate = true;

            textureCache.set(baseUrl, { texture: originalTexture, maskTexture });
            textureCache.set(baseDir, { texture: originalTexture, maskTexture });
            textureCache.set("/panaroma/outdoor/outdoor_1", { texture: originalTexture, maskTexture });
            textureCache.set("outdoor_1", { texture: originalTexture, maskTexture });
            console.log(`[360 Panorama] Original outdoor photo and floor/wall mask textures ready for Outdoor 1 (${baseDir})!`);
            if (onSuccess) onSuccess(originalTexture, baseUrl, maskTexture);
        } catch (err) {
            console.warn(`Failed to convert panorama for Outdoor 1 (${baseDir}):`, err);
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const onImgError = (source) => {
        console.warn(`Failed to load Outdoor 1 image: ${source} from ${baseDir}`);
        if (!hasHandledError) {
            hasHandledError = true;
            if (onError) onError(createFallbackCanvasTexture());
        }
    };

    const loadSingleImage = (candidateList, onDone, onFail) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        let idx = 0;
        const tryNext = () => {
            if (idx >= candidateList.length) {
                console.warn(`[360 Panorama] All candidates failed for outdoor:`, candidateList);
                if (onFail) onFail();
                return;
            }
            img.src = candidateList[idx++];
        };
        img.onload = () => onDone(img);
        img.onerror = () => tryNext();
        tryNext();
        return img;
    };

    loadSingleImage(candidates.cuttA, (img) => { imgCutA = img; onImageLoad(); }, () => onImgError("cutt_A"));
    loadSingleImage(candidates.cuttB, (img) => { imgCuttB = img; onImageLoad(); }, () => onImgError("cutt_B"));
    loadSingleImage(candidates.detect, (img) => { imgDetect = img; onImageLoad(); }, () => onImgError("detect_floor_wall"));
    loadSingleImage(candidates.glossyA, (img) => { imgA = img; onImageLoad(); }, () => onImgError("glossy_A"));
    loadSingleImage(candidates.glossyB, (img) => { imgB = img; onImageLoad(); }, () => onImgError("glossy_B"));
}

export function loadKitchen1Panorama(baseUrl, onSuccess, onError, maxAnisotropy = 16) {
    return loadNewLivingRoom1Panorama(baseUrl || "/panaroma/kitchen/kitchen_1", onSuccess, onError, maxAnisotropy);
}

export const loadSpatialAtlasPanorama = loadNewLivingRoom1Panorama;

