import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { usePanoramaTexture } from "../../hooks/usePanoramaTexture";
import { optimizePanoramaTexture } from "../../utils/panoramaLoader";
import { getTileTexture } from "../../utils/tileTextureGenerator";
import { WALL_COLORS, WALL_COLOR_ID_MAP } from "../../utils/roomWalls";
import { parseTileSizeMm } from "../../utils/tileUtils";

const GROUT_COLOR_MAP = {
    white: new THREE.Color("#ffffff"),
    "light-grey": new THREE.Color("#cbd5e1"),
    charcoal: new THREE.Color("#334155"),
    beige: new THREE.Color("#fef3c7"),
};

export function resolveGroutColor(gc) {
    if (!gc || gc === "transparent") return new THREE.Color("#334155");
    if (GROUT_COLOR_MAP[gc]) return GROUT_COLOR_MAP[gc];
    try {
        return new THREE.Color(gc);
    } catch (_) {
        return new THREE.Color("#334155");
    }
}

const PATTERN_INDEX_MAP = {
    grid: 0,
    straight: 0,
    stack: 0,
    staggered: 1,
    brick: 1,
    row: 1,
    column: 1,
    diagonal: 2,
    herringbone: 3,
};

function createSolidTexture(color = "#ffffff") {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 4, 4);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

const defaultWhiteTex = createSolidTexture("#ffffff");

function parseTileSize(sizeOrTile) {
    if (!sizeOrTile) return new THREE.Vector2(60, 60);
    const target = (typeof sizeOrTile === "object" && (sizeOrTile.size || sizeOrTile.dimensions))
        ? (sizeOrTile.size || sizeOrTile.dimensions)
        : sizeOrTile;
    const parsed = parseTileSizeMm(target);
    if (parsed && parsed.width && parsed.height) {
        let w = parsed.width * 0.1;
        let h = parsed.height * 0.1;
        return new THREE.Vector2(Math.max(10, w), Math.max(10, h));
    }
    if (typeof target === "object") {
        let w = Number(target.width) || 600;
        let h = Number(target.height) || 600;
        if (w > 150) {
            w = w * 0.1;
            h = h * 0.1;
        }
        return new THREE.Vector2(Math.max(10, w), Math.max(10, h));
    }
    return new THREE.Vector2(60, 60);
}

function getGlossiness(finish) {
    const f = String(finish || "").toLowerCase();
    if (f.includes("glossy") || f.includes("high-gloss") || f.includes("polished")) return 0.95;
    if (f.includes("satin") || f.includes("semi")) return 0.6;
    if (f.includes("matte") || f.includes("rustic")) return 0.2;
    return 0.7;
}

export default function PanoramaViewer({
    panoramaUrl = "/panaroma/living_room/living_1",
    autoRotate = false,
    rotationSpeed = 0.08,
    autoRotateStyle = "orbit",
    autoRotateSpeed = 1,
    autoRotateDirection = 1,
    fov = 52,
    minFov = 20,
    maxFov = 115,
    initialLon = 0,
    initialLat = 0,
    hotspots = [],
    onHotspotClick = () => { },
    showHotspots = true,
    onViewerReady = () => { },
    lightingExposure = 1.0,
    lightingColor = [1.0, 1.0, 1.0],
    envLightIntensity = 1.0,
    envLightColor = [1.0, 1.0, 1.0],
    roomLightIntensity = 1.0,
    roomLightColor = [1.0, 1.0, 1.0],
    onYawChange = () => { },
    activeFloorTile = null,
    activeWallTile = null,
    selectedWall = "all",
    selectedWallColor = "orange",
    wallColorTiles = null,
    groutColor = "white",
    groutWidth = 2,
    tilePattern = "grid",
    activeSurfaceTarget = "wall",
}) {
    const containerRef = useRef(null);
    const rendererRef = useRef(null);
    const cameraRef = useRef(null);
    const sceneRef = useRef(null);
    const sphereRef = useRef(null);
    const animFrameIdRef = useRef(null);

    const minFovRef = useRef(minFov);
    minFovRef.current = minFov;
    const maxFovRef = useRef(maxFov);
    maxFovRef.current = maxFov;
    const rotationSpeedRef = useRef(rotationSpeed);
    rotationSpeedRef.current = rotationSpeed;

    const [hotspotPositions, setHotspotPositions] = useState([]);

    // Texture loader hook: loads authentic 360 room photo & semantic floor/wall mask
    const { texture, maskTexture, isLoading, loadError, resolvedUrl } = usePanoramaTexture(panoramaUrl);

    // Three.js Pointer Drag State
    const isUserInteractingRef = useRef(false);
    const onPointerDownPointerXRef = useRef(0);
    const onPointerDownPointerYRef = useRef(0);
    const onPointerDownLonRef = useRef(0);
    const onPointerDownLatRef = useRef(0);

    // Spherical Angles
    const targetLonRef = useRef(initialLon);
    const targetLatRef = useRef(initialLat);
    const lonRef = useRef(initialLon);
    const latRef = useRef(initialLat);

    // Zoom State
    const targetFovRef = useRef(fov);
    const currentFovRef = useRef(fov);

    const autoRotateRef = useRef(autoRotate);
    const autoRotateStyleRef = useRef(autoRotateStyle);
    const autoRotateSpeedRef = useRef(autoRotateSpeed);
    const autoRotateDirectionRef = useRef(autoRotateDirection);
    const autoRotateTimeRef = useRef(0);
    const baseLatRef = useRef(initialLat);
    const centerLonRef = useRef(initialLon);
    const lastUserInteractionTimeRef = useRef(0);
    const tourWaypointRef = useRef(initialLon);
    const tourLastStepTimeRef = useRef(performance.now());
    const touchStartDistRef = useRef(0);
    const savedFovRef = useRef(fov);
    const prevStyleRef = useRef(autoRotateStyle);

    useEffect(() => {
        autoRotateRef.current = autoRotate;
        if (autoRotate) {
            if (autoRotateStyleRef.current === "wide") {
                savedFovRef.current = targetFovRef.current;
                targetFovRef.current = Math.min(96, maxFovRef.current || 96);
            }
            baseLatRef.current = targetLatRef.current;
            centerLonRef.current = targetLonRef.current;
            tourWaypointRef.current = targetLonRef.current;
            tourLastStepTimeRef.current = performance.now();
            autoRotateTimeRef.current = 0;
        } else {
            if (autoRotateStyleRef.current === "wide" && savedFovRef.current) {
                targetFovRef.current = savedFovRef.current;
            }
        }
    }, [autoRotate]);

    useEffect(() => {
        rotationSpeedRef.current = rotationSpeed;
    }, [rotationSpeed]);

    useEffect(() => {
        if (autoRotateStyle === "wide" && prevStyleRef.current !== "wide") {
            savedFovRef.current = targetFovRef.current;
            if (autoRotate) {
                targetFovRef.current = Math.min(96, maxFovRef.current || 96);
            }
        } else if (prevStyleRef.current === "wide" && autoRotateStyle !== "wide") {
            if (savedFovRef.current) {
                targetFovRef.current = savedFovRef.current;
            }
        }
        prevStyleRef.current = autoRotateStyle;

        autoRotateStyleRef.current = autoRotateStyle;
        baseLatRef.current = targetLatRef.current;
        centerLonRef.current = targetLonRef.current;
        tourWaypointRef.current = targetLonRef.current;
        tourLastStepTimeRef.current = performance.now();
        autoRotateTimeRef.current = 0;
    }, [autoRotateStyle, autoRotate]);

    useEffect(() => {
        autoRotateSpeedRef.current = autoRotateSpeed;
    }, [autoRotateSpeed]);

    useEffect(() => {
        autoRotateDirectionRef.current = autoRotateDirection;
    }, [autoRotateDirection]);

    useEffect(() => {
        targetFovRef.current = fov;
    }, [fov]);

    // Reset starting angles on panorama change
    useEffect(() => {
        targetLonRef.current = initialLon;
        lonRef.current = initialLon;
        targetLatRef.current = initialLat;
        latRef.current = initialLat;
        baseLatRef.current = initialLat;
        centerLonRef.current = initialLon;
        tourWaypointRef.current = initialLon;
        tourLastStepTimeRef.current = performance.now();
        autoRotateTimeRef.current = 0;
    }, [panoramaUrl, initialLon, initialLat]);

    // Update texture & mask on sphere material whenever loaded
    useEffect(() => {
        if (sphereRef.current && rendererRef.current) {
            const maxAnisotropy = rendererRef.current.capabilities.getMaxAnisotropy();
            const mat = sphereRef.current.material;
            if (mat && mat.uniforms) {
                if (texture) {
                    mat.uniforms.uOriginalTex.value = optimizePanoramaTexture(texture, maxAnisotropy);
                }
                if (maskTexture) {
                    maskTexture.colorSpace = THREE.NoColorSpace;
                    maskTexture.generateMipmaps = false;
                    maskTexture.minFilter = THREE.LinearFilter;
                    maskTexture.magFilter = THREE.LinearFilter;
                    mat.uniforms.uMaskTex.value = maskTexture;
                    mat.uniforms.uHasMask.value = true;
                } else {
                    mat.uniforms.uHasMask.value = false;
                }
                mat.needsUpdate = true;
            }
        }
    }, [texture, maskTexture]);

    // Update Floor Shader uniforms dynamically on sphere material
    useEffect(() => {
        if (sphereRef.current) {
            const mat = sphereRef.current.material;
            if (mat && mat.uniforms) {
                mat.uniforms.uHasFloorTile.value = !!activeFloorTile;
                if (activeFloorTile) {
                    const floorTex = getTileTexture(activeFloorTile);
                    if (floorTex && rendererRef.current) {
                        floorTex.anisotropy = rendererRef.current.capabilities.getMaxAnisotropy();
                        floorTex.needsUpdate = true;
                    }
                    mat.uniforms.uFloorTileTex.value = floorTex || defaultWhiteTex;
                    mat.uniforms.uFloorTileSize.value = parseTileSize(activeFloorTile.size || activeFloorTile);
                    mat.uniforms.uFloorGlossiness.value = getGlossiness(activeFloorTile.finish);
                    mat.uniforms.uFloorPattern.value = PATTERN_INDEX_MAP[tilePattern] ?? 0;
                }
                mat.needsUpdate = true;
            }
        }
    }, [activeFloorTile, tilePattern]);

    // Update Grout uniforms dynamically
    useEffect(() => {
        if (sphereRef.current) {
            const mat = sphereRef.current.material;
            if (mat && mat.uniforms) {
                mat.uniforms.uFloorGroutWidth.value = Math.max(0.003, (groutWidth || 2) * 0.004);
                mat.uniforms.uFloorGroutColor.value = resolveGroutColor(groutColor);
                mat.needsUpdate = true;
            }
        }
    }, [groutColor, groutWidth]);

    const isBedroom = String(panoramaUrl || "").includes("bedroom");

    const effectiveLeftTile = wallColorTiles ? (wallColorTiles.left || null) : activeWallTile;

    const effectiveOrangeTile = wallColorTiles ? (wallColorTiles.orange || null) : activeWallTile;

    const effectiveBlueTile = wallColorTiles ? (wallColorTiles.blue || null) : activeWallTile;

    const effectiveGreenTile = wallColorTiles ? (wallColorTiles.green || null) : activeWallTile;

    // Update Color-Based Wall Shader uniforms dynamically on sphere material
    useEffect(() => {
        if (sphereRef.current) {
            const mat = sphereRef.current.material;
            if (mat && mat.uniforms) {
                const maxAniso = rendererRef.current ? rendererRef.current.capabilities.getMaxAnisotropy() : 16;

                // 0. Left Wall (#ff6300 / Window Wall)
                mat.uniforms.uHasLeftTile.value = !!effectiveLeftTile;
                if (effectiveLeftTile) {
                    const tex = getTileTexture(effectiveLeftTile);
                    if (tex && rendererRef.current) {
                        tex.anisotropy = maxAniso;
                        tex.needsUpdate = true;
                    }
                    mat.uniforms.uLeftTileTex.value = tex || defaultWhiteTex;
                    mat.uniforms.uLeftTileSize.value = parseTileSize(effectiveLeftTile.size || effectiveLeftTile);
                    mat.uniforms.uLeftGlossiness.value = getGlossiness(effectiveLeftTile.finish);
                    mat.uniforms.uLeftPattern.value = PATTERN_INDEX_MAP[tilePattern] ?? 0;
                }

                // 1. Orange Wall (Coral/Orange)
                mat.uniforms.uHasOrangeTile.value = !!effectiveOrangeTile;
                if (effectiveOrangeTile) {
                    const tex = getTileTexture(effectiveOrangeTile);
                    if (tex && rendererRef.current) {
                        tex.anisotropy = maxAniso;
                        tex.needsUpdate = true;
                    }
                    mat.uniforms.uOrangeTileTex.value = tex || defaultWhiteTex;
                    mat.uniforms.uOrangeTileSize.value = parseTileSize(effectiveOrangeTile.size || effectiveOrangeTile);
                    mat.uniforms.uOrangeGlossiness.value = getGlossiness(effectiveOrangeTile.finish);
                    mat.uniforms.uOrangePattern.value = PATTERN_INDEX_MAP[tilePattern] ?? 0;
                }

                // 2. Sky-Blue Wall
                mat.uniforms.uHasBlueTile.value = !!effectiveBlueTile;
                if (effectiveBlueTile) {
                    const tex = getTileTexture(effectiveBlueTile);
                    if (tex && rendererRef.current) {
                        tex.anisotropy = maxAniso;
                        tex.needsUpdate = true;
                    }
                    mat.uniforms.uBlueTileTex.value = tex || defaultWhiteTex;
                    mat.uniforms.uBlueTileSize.value = parseTileSize(effectiveBlueTile.size || effectiveBlueTile);
                    mat.uniforms.uBlueGlossiness.value = getGlossiness(effectiveBlueTile.finish);
                    mat.uniforms.uBluePattern.value = PATTERN_INDEX_MAP[tilePattern] ?? 0;
                }

                // 3. Green Wall (Accent)
                mat.uniforms.uHasGreenTile.value = !!effectiveGreenTile;
                if (effectiveGreenTile) {
                    const tex = getTileTexture(effectiveGreenTile);
                    if (tex && rendererRef.current) {
                        tex.anisotropy = maxAniso;
                        tex.needsUpdate = true;
                    }
                    mat.uniforms.uGreenTileTex.value = tex || defaultWhiteTex;
                    mat.uniforms.uGreenTileSize.value = parseTileSize(effectiveGreenTile.size || effectiveGreenTile);
                    mat.uniforms.uGreenGlossiness.value = getGlossiness(effectiveGreenTile.finish);
                    mat.uniforms.uGreenPattern.value = PATTERN_INDEX_MAP[tilePattern] ?? 0;
                }

                mat.needsUpdate = true;
            }
        }
    }, [effectiveLeftTile, effectiveOrangeTile, effectiveBlueTile, effectiveGreenTile, tilePattern]);

    // Dynamically update lighting exposure and color
    useEffect(() => {
        if (rendererRef.current) {
            rendererRef.current.toneMappingExposure = lightingExposure;
        }
        if (sphereRef.current?.material?.uniforms?.uExposure) {
            sphereRef.current.material.uniforms.uExposure.value = lightingExposure;
        }
    }, [lightingExposure]);

    useEffect(() => {
        if (sphereRef.current?.material?.uniforms?.uLightColor) {
            const col = Array.isArray(lightingColor)
                ? new THREE.Vector3(lightingColor[0], lightingColor[1], lightingColor[2])
                : new THREE.Vector3(1.0, 1.0, 1.0);
            sphereRef.current.material.uniforms.uLightColor.value = col;
        }
    }, [lightingColor]);

    useEffect(() => {
        if (sphereRef.current?.material?.uniforms?.uEnvLightIntensity) {
            sphereRef.current.material.uniforms.uEnvLightIntensity.value = envLightIntensity;
        }
    }, [envLightIntensity]);

    useEffect(() => {
        if (sphereRef.current?.material?.uniforms?.uEnvLightColor) {
            const col = Array.isArray(envLightColor)
                ? new THREE.Vector3(envLightColor[0], envLightColor[1], envLightColor[2])
                : new THREE.Vector3(1.04, 1.04, 1.06);
            sphereRef.current.material.uniforms.uEnvLightColor.value = col;
        }
    }, [envLightColor]);

    useEffect(() => {
        if (sphereRef.current?.material?.uniforms?.uRoomLightIntensity) {
            sphereRef.current.material.uniforms.uRoomLightIntensity.value = roomLightIntensity;
        }
    }, [roomLightIntensity]);

    useEffect(() => {
        if (sphereRef.current?.material?.uniforms?.uRoomLightColor) {
            const col = Array.isArray(roomLightColor)
                ? new THREE.Vector3(roomLightColor[0], roomLightColor[1], roomLightColor[2])
                : new THREE.Vector3(1.06, 1.03, 0.98);
            sphereRef.current.material.uniforms.uRoomLightColor.value = col;
        }
    }, [roomLightColor]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const startFov = 52;
        targetFovRef.current = startFov;
        currentFovRef.current = startFov;

        // 1. Scene
        const scene = new THREE.Scene();
        sceneRef.current = scene;

        // 2. Camera
        const cWidth = container.clientWidth || window.innerWidth;
        const cHeight = container.clientHeight || window.innerHeight;
        const camera = new THREE.PerspectiveCamera(
            startFov,
            cWidth / Math.max(1, cHeight),
            1,
            1200
        );
        camera.target = new THREE.Vector3(0, 0, 0);
        cameraRef.current = camera;

        // 3. WebGL Renderer
        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            precision: "highp",
            preserveDrawingBuffer: true,
        });

        renderer.setPixelRatio(window.devicePixelRatio || 1);
        const initWidth = cWidth;
        const initHeight = cHeight;
        renderer.setSize(initWidth, initHeight, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.toneMappingExposure = 1.0;
        rendererRef.current = renderer;

        while (container.firstChild) {
            container.removeChild(container.firstChild);
        }
        container.appendChild(renderer.domElement);

        // 4. Inverted 360 Panorama Sphere
        const geometry = new THREE.SphereGeometry(500, 120, 60);
        geometry.scale(-1, 1, 1);
        geometry.rotateY(Math.PI);

        const defaultWhiteTex = createSolidTexture("#ffffff");
        const defaultBlackTex = createSolidTexture("#000000");

        let initialTex = null;
        let initialMask = null;
        const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
        if (texture) {
            initialTex = optimizePanoramaTexture(texture, maxAnisotropy);
        }
        if (maskTexture) {
            maskTexture.colorSpace = THREE.NoColorSpace;
            maskTexture.generateMipmaps = false;
            maskTexture.minFilter = THREE.LinearFilter;
            maskTexture.magFilter = THREE.LinearFilter;
            initialMask = maskTexture;
        }

        const sphereVertexShader = `
      varying vec3 vWorldPosition;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `;

        const sphereFragmentShader = `
      uniform sampler2D uOriginalTex;
      uniform sampler2D uMaskTex;
      uniform bool uHasMask;

      // Floor Tile Uniforms
      uniform bool uHasFloorTile;
      uniform sampler2D uFloorTileTex;
      uniform vec2 uFloorTileSize;
      uniform int uFloorPattern;
      uniform float uFloorGlossiness;
      uniform float uFloorHeight;

      // Color-Based Wall Tile Uniforms (detect_floor_wall.png)
      // Orange Wall (colorId = 1: Sofa wall, bay window left, entrance right)
      uniform bool uHasOrangeTile;
      uniform sampler2D uOrangeTileTex;
      uniform vec2 uOrangeTileSize;
      uniform int uOrangePattern;
      uniform float uOrangeGlossiness;

      // Sky-Blue Wall (colorId = 2: TV wall, entrance left)
      uniform bool uHasBlueTile;
      uniform sampler2D uBlueTileTex;
      uniform vec2 uBlueTileSize;
      uniform int uBluePattern;
      uniform float uBlueGlossiness;

      // Green Wall (colorId = 3: Entrance center accent)
      uniform bool uHasGreenTile;
      uniform sampler2D uGreenTileTex;
      uniform vec2 uGreenTileSize;
      uniform int uGreenPattern;
      uniform float uGreenGlossiness;

      // Left Wall (colorId = 4: Left Window Wall #ff6300)
      uniform bool uHasLeftTile;
      uniform sampler2D uLeftTileTex;
      uniform vec2 uLeftTileSize;
      uniform int uLeftPattern;
      uniform float uLeftGlossiness;

      uniform float uWallDistance;

      uniform float uExposure;
      uniform vec3 uLightColor;

      // Environment & Room Lighting Concept Uniforms
      uniform float uEnvLightIntensity;
      uniform vec3 uEnvLightColor;
      uniform float uRoomLightIntensity;
      uniform vec3 uRoomLightColor;

      varying vec3 vWorldPosition;
      varying vec2 vUv;

      void main() {
        vec3 ray = normalize(vWorldPosition);
        vec4 baseSample = texture2D(uOriginalTex, vUv);

        // Authentic original room image colors with linear exposure scaling (zero high-contrast distortion)
        vec3 origColor = baseSample.rgb * uExposure * uLightColor;

        // If no surface tile is active or mask is absent, render authentic room photo
        bool anyTileActive = uHasFloorTile || uHasOrangeTile || uHasBlueTile || uHasGreenTile || uHasLeftTile;
        if (!uHasMask || !anyTileActive) {
          gl_FragColor = vec4(origColor, 1.0);
          return;
        }

        vec4 maskPixel = texture2D(uMaskTex, vUv);
        float floorMask = maskPixel.r; // R = Floor (Blue in detect_floor_wall + cutt_B nadir)
        float wallMask  = maskPixel.g; // G = Wall (detected walls in detect_floor_wall)

        // If outside both detected tile areas, preserve authentic photo in true original colors
        if (floorMask <= 0.05 && wallMask <= 0.05) {
          gl_FragColor = vec4(origColor, 1.0);
          return;
        }

        // Identify wall color from Channel B in detect_floor_wall:
        // 1 = Orange (bVal ~ 60)
        // 2 = Sky-Blue (bVal ~ 120)
        // 3 = Green (bVal ~ 180)
        // 4 = Left Wall (bVal ~ 240, detect color #ff6300)
        int wallColorId = 0;
        float bVal = maskPixel.b * 255.0;
        if (bVal >= 30.0 && bVal < 90.0) {
          wallColorId = 1; // Orange / Coral Wall (Back Wall in bathroom)
        } else if (bVal >= 90.0 && bVal < 150.0) {
          wallColorId = 2; // Sky-Blue Wall (Center / Vanity Wall)
        } else if (bVal >= 150.0 && bVal < 210.0) {
          wallColorId = 3; // Green Wall (Right / Shower Wall)
        } else if (bVal >= 210.0) {
          wallColorId = 4; // Left Wall (Window Wall #ff6300)
        }

        // Fallback for general wall mask if bVal didn't identify a specific wall channel:
        if (wallColorId == 0 && wallMask > 0.10) {
          float absX = abs(ray.x);
          float absZ = abs(ray.z);
          if (absZ >= absX) {
            wallColorId = ray.z > 0.0 ? 2 : 1; // Front (Center) or Back Wall
          } else {
            wallColorId = ray.x > 0.0 ? 3 : 4; // Right or Left Wall
          }
        }

        bool hasTileOnThisWall = (wallColorId == 1 && uHasOrangeTile) ||
                                 (wallColorId == 2 && uHasBlueTile) ||
                                 (wallColorId == 3 && uHasGreenTile) ||
                                 (wallColorId == 4 && uHasLeftTile);

        // Full room floor segmentation:
        // Floor tile renders edge-to-edge into all room corners and perimeter:
        // 1. floorMask must be present (floorMask > 0.06)
        // 2. floorMask dominates or ray points clearly downward below horizon
        // 3. ray points downward below horizon (ray.y < -0.005)
        bool isFloorCandidate = (floorMask > 0.06) && (floorMask >= wallMask || ray.y < -0.20) && (ray.y < -0.005);

        // If outside tile areas or this wall has no tile, preserve authentic photo
        if (!hasTileOnThisWall && (!isFloorCandidate || !uHasFloorTile)) {
          gl_FragColor = vec4(origColor, 1.0);
          return;
        }

        vec3 finalColor = origColor;

        // 1. FLOOR TILE RENDERING (blue detected region from detect_floor_wall & cutt_B floor nadir)
        // Strictly isolated: ONLY renders on authentic floor, NEVER on walls, ceiling, or outside void!
        if (uHasFloorTile && isFloorCandidate) {
          float safeRayY = min(ray.y, -0.001);
          float t = -uFloorHeight / safeRayY;
          vec3 floorHit = ray * t;
          float floorDist = max(abs(floorHit.x), abs(floorHit.z));
          float maxFloorDist = max(uWallDistance * 4.0, 1200.0);

          // Floor renders fully into all room corners and distant edges without premature truncation
          if (floorDist < maxFloorDist) {
            vec2 p = floorHit.xz;

            vec2 tileCoord;
            if (uFloorPattern == 2) {
              float c = 0.70710678;
              vec2 diag = vec2(p.x * c - p.y * c, p.x * c + p.y * c);
              tileCoord = diag / uFloorTileSize;
            } else {
              tileCoord = p / uFloorTileSize;
              if (uFloorPattern == 1) {
                float row = floor(tileCoord.y);
                if (mod(row, 2.0) > 0.5) tileCoord.x += 0.5;
              }
            }

            // Sample tile with continuous repeat wrapping (no fract derivative seam artifacts)
            vec4 tileSample = texture2D(uFloorTileTex, tileCoord);
            vec3 tileRgb = tileSample.rgb;
            if (tileSample.a < 0.05) {
              tileRgb = vec3(0.92, 0.90, 0.88);
            }

            // === DUAL ILLUMINATION: ENVIRONMENT LIGHTING + ROOM LIGHTING ===
            vec3 envLight = uEnvLightColor * uEnvLightIntensity;
            vec3 roomLight = uRoomLightColor * uRoomLightIntensity;
            vec3 totalFloorIllum = (envLight * 0.50 + roomLight * 0.50) * uExposure * uLightColor;

            // Soft Contact Ambient Occlusion (preserves furniture leg shadows without high contrast):
            float baseLum = dot(baseSample.rgb, vec3(0.299, 0.587, 0.114));
            float contactAO = clamp(baseLum * 0.25 + 0.80, 0.80, 1.0);

            // Primary diffuse surface color (pure, vibrant, true-to-life tile colors):
            vec3 surfaceColor = tileRgb * totalFloorIllum * contactAO;

            // Environment Reflection & Specular Sheen (Polished / Glossy Finish):
            if (uFloorGlossiness > 0.1) {
              vec3 photoRefl = max(baseSample.rgb - vec3(0.68), vec3(0.0)) * (uFloorGlossiness * 0.35);
              surfaceColor += photoRefl;
            }

            // Distant horizon safety fade only beyond 11 meters; 100% solid opacity in all corners
            float distFade = 1.0 - smoothstep(maxFloorDist - 100.0, maxFloorDist, floorDist);
            float floorBlend = smoothstep(0.06, 0.30, floorMask) * distFade;
            finalColor = mix(origColor, surfaceColor, floorBlend);
          }
        }

        // 2. WALL TILE RENDERING (Color-based: Orange, Sky-Blue, Green, Left)
        // NO GROUT LINES: completely seamless edge-to-edge tile rendering
        if (wallMask > 0.15 && hasTileOnThisWall && (wallMask > floorMask || !uHasFloorTile)) {
          float absX = abs(ray.x);
          float absZ = abs(ray.z);
          vec2 wallUVCoord;

          if (absX >= absZ) {
            if (ray.x > 0.0) {
              // RIGHT Wall (+X) -> TV Wall
              float t = uWallDistance / max(ray.x, 0.005);
              vec3 hit = ray * t;
              wallUVCoord = vec2(-hit.z, hit.y);
            } else {
              // LEFT Wall (-X) -> Sofa Wall
              float t = -uWallDistance / min(ray.x, -0.005);
              vec3 hit = ray * t;
              wallUVCoord = vec2(hit.z, hit.y);
            }
          } else {
            if (ray.z > 0.0) {
              // FRONT Wall (+Z) -> Bay Window Wall
              float t = uWallDistance / max(ray.z, 0.005);
              vec3 hit = ray * t;
              wallUVCoord = vec2(hit.x, hit.y);
            } else {
              // BACK Wall (-Z) -> Entrance Wall
              float t = -uWallDistance / min(ray.z, -0.005);
              vec3 hit = ray * t;
              wallUVCoord = vec2(-hit.x, hit.y);
            }
          }

          vec2 activeTileSize = vec2(60.0);
          int activePattern = 0;
          float activeGlossiness = 0.0;
          vec4 tileSample = vec4(0.0);

          if (wallColorId == 1) {
            activeTileSize = uOrangeTileSize;
            activePattern = uOrangePattern;
            activeGlossiness = uOrangeGlossiness;
          } else if (wallColorId == 2) {
            activeTileSize = uBlueTileSize;
            activePattern = uBluePattern;
            activeGlossiness = uBlueGlossiness;
          } else if (wallColorId == 3) {
            activeTileSize = uGreenTileSize;
            activePattern = uGreenPattern;
            activeGlossiness = uGreenGlossiness;
          } else if (wallColorId == 4) {
            activeTileSize = uLeftTileSize;
            activePattern = uLeftPattern;
            activeGlossiness = uLeftGlossiness;
          }

          vec2 wallTileCoord = wallUVCoord / activeTileSize;
          if (activePattern == 1) {
            float row = floor(wallTileCoord.y);
            if (mod(row, 2.0) > 0.5) wallTileCoord.x += 0.5;
          } else if (activePattern == 2) {
            float c = 0.70710678;
            wallTileCoord = vec2(wallTileCoord.x * c - wallTileCoord.y * c, wallTileCoord.x * c + wallTileCoord.y * c);
          }

          if (wallColorId == 1) {
            tileSample = texture2D(uOrangeTileTex, wallTileCoord);
          } else if (wallColorId == 2) {
            tileSample = texture2D(uBlueTileTex, wallTileCoord);
          } else if (wallColorId == 3) {
            tileSample = texture2D(uGreenTileTex, wallTileCoord);
          } else if (wallColorId == 4) {
            tileSample = texture2D(uLeftTileTex, wallTileCoord);
          }

          vec3 tileRgb = tileSample.rgb;
          if (tileSample.a < 0.05) {
            tileRgb = vec3(0.92, 0.90, 0.88);
          }

          // Wall Illumination from Environment Daylight & Room Downlights:
          vec3 wallTotalIllum = (uEnvLightColor * (uEnvLightIntensity * 0.50) + uRoomLightColor * (uRoomLightIntensity * 0.50)) * uExposure * uLightColor;
          float wallBaseLum = dot(baseSample.rgb, vec3(0.299, 0.587, 0.114));
          float wallAO = clamp(wallBaseLum * 0.25 + 0.80, 0.80, 1.0);

          vec3 wallSurface = tileRgb * wallTotalIllum * wallAO;

          if (activeGlossiness > 0.1) {
            vec3 refl = max(baseSample.rgb - vec3(0.68), vec3(0.0)) * (activeGlossiness * 0.35);
            wallSurface += refl;
          }

          finalColor = mix(finalColor, wallSurface, smoothstep(0.05, 0.35, wallMask));
        }

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

        const initialFloorTex = activeFloorTile ? getTileTexture(activeFloorTile) : null;
        const initialLeftTex = effectiveLeftTile ? getTileTexture(effectiveLeftTile) : null;
        const initialOrangeTex = effectiveOrangeTile ? getTileTexture(effectiveOrangeTile) : null;
        const initialBlueTex = effectiveBlueTile ? getTileTexture(effectiveBlueTile) : null;
        const initialGreenTex = effectiveGreenTile ? getTileTexture(effectiveGreenTile) : null;

        const material = new THREE.ShaderMaterial({
            vertexShader: sphereVertexShader,
            fragmentShader: sphereFragmentShader,
            uniforms: {
                uOriginalTex: { value: initialTex || texture || defaultWhiteTex },
                uMaskTex: { value: initialMask || maskTexture || defaultBlackTex },
                uHasMask: { value: !!(initialMask || maskTexture) },

                uHasFloorTile: { value: !!activeFloorTile },
                uFloorTileTex: { value: initialFloorTex || defaultWhiteTex },
                uFloorTileSize: { value: parseTileSize(activeFloorTile?.size || activeFloorTile) },
                uFloorGroutWidth: { value: Math.max(0.003, (groutWidth || 2) * 0.004) },
                uFloorGroutColor: { value: resolveGroutColor(groutColor) },
                uFloorPattern: { value: PATTERN_INDEX_MAP[tilePattern] ?? 0 },
                uFloorGlossiness: { value: getGlossiness(activeFloorTile?.finish) },
                uFloorHeight: { value: 140.0 },

                // Left Wall (#ff6300)
                uHasLeftTile: { value: !!effectiveLeftTile },
                uLeftTileTex: { value: initialLeftTex || defaultWhiteTex },
                uLeftTileSize: { value: parseTileSize(effectiveLeftTile?.size || effectiveLeftTile) },
                uLeftPattern: { value: PATTERN_INDEX_MAP[tilePattern] ?? 0 },
                uLeftGlossiness: { value: getGlossiness(effectiveLeftTile?.finish) },

                // Orange Wall (Coral/Orange)
                uHasOrangeTile: { value: !!effectiveOrangeTile },
                uOrangeTileTex: { value: initialOrangeTex || defaultWhiteTex },
                uOrangeTileSize: { value: parseTileSize(effectiveOrangeTile?.size || effectiveOrangeTile) },
                uOrangePattern: { value: PATTERN_INDEX_MAP[tilePattern] ?? 0 },
                uOrangeGlossiness: { value: getGlossiness(effectiveOrangeTile?.finish) },

                // Sky-Blue Wall
                uHasBlueTile: { value: !!effectiveBlueTile },
                uBlueTileTex: { value: initialBlueTex || defaultWhiteTex },
                uBlueTileSize: { value: parseTileSize(effectiveBlueTile?.size || effectiveBlueTile) },
                uBluePattern: { value: PATTERN_INDEX_MAP[tilePattern] ?? 0 },
                uBlueGlossiness: { value: getGlossiness(effectiveBlueTile?.finish) },

                // Green Wall
                uHasGreenTile: { value: !!effectiveGreenTile },
                uGreenTileTex: { value: initialGreenTex || defaultWhiteTex },
                uGreenTileSize: { value: parseTileSize(effectiveGreenTile?.size || effectiveGreenTile) },
                uGreenPattern: { value: PATTERN_INDEX_MAP[tilePattern] ?? 0 },
                uGreenGlossiness: { value: getGlossiness(effectiveGreenTile?.finish) },

                uWallDistance: { value: 240.0 },

                uExposure: { value: lightingExposure },
                uLightColor: {
                    value: Array.isArray(lightingColor)
                        ? new THREE.Vector3(lightingColor[0], lightingColor[1], lightingColor[2])
                        : new THREE.Vector3(1.0, 1.0, 1.0),
                },
                uEnvLightIntensity: { value: envLightIntensity },
                uEnvLightColor: {
                    value: Array.isArray(envLightColor)
                        ? new THREE.Vector3(envLightColor[0], envLightColor[1], envLightColor[2])
                        : new THREE.Vector3(1.04, 1.04, 1.06),
                },
                uRoomLightIntensity: { value: roomLightIntensity },
                uRoomLightColor: {
                    value: Array.isArray(roomLightColor)
                        ? new THREE.Vector3(roomLightColor[0], roomLightColor[1], roomLightColor[2])
                        : new THREE.Vector3(1.06, 1.03, 0.98),
                },
            },
            side: THREE.FrontSide,
            depthWrite: false,
            depthTest: false,
        });

        const sphere = new THREE.Mesh(geometry, material);
        sphereRef.current = sphere;
        scene.add(sphere);

        // Pointer Drag Controls
        const onPointerDown = (event) => {
            isUserInteractingRef.current = true;
            onPointerDownPointerXRef.current = event.clientX;
            onPointerDownPointerYRef.current = event.clientY;
            onPointerDownLonRef.current = targetLonRef.current;
            onPointerDownLatRef.current = targetLatRef.current;
        };

        const onPointerMove = (event) => {
            if (!isUserInteractingRef.current) return;

            const sensitivity = (currentFovRef.current / 75) * 0.15;
            targetLonRef.current =
                (onPointerDownPointerXRef.current - event.clientX) * sensitivity +
                onPointerDownLonRef.current;
            targetLatRef.current =
                (event.clientY - onPointerDownPointerYRef.current) * sensitivity +
                onPointerDownLatRef.current;

            targetLatRef.current = Math.max(-85, Math.min(85, targetLatRef.current));
        };

        const handleInteractionEnd = () => {
            isUserInteractingRef.current = false;
            lastUserInteractionTimeRef.current = performance.now();
            baseLatRef.current = targetLatRef.current;
            centerLonRef.current = targetLonRef.current;
            tourWaypointRef.current = targetLonRef.current;
            tourLastStepTimeRef.current = performance.now();
            autoRotateTimeRef.current = 0;
        };

        const onPointerUp = () => {
            handleInteractionEnd();
        };

        // Touch Controls
        const onTouchStart = (event) => {
            if (event.touches.length === 1) {
                isUserInteractingRef.current = true;
                onPointerDownPointerXRef.current = event.touches[0].clientX;
                onPointerDownPointerYRef.current = event.touches[0].clientY;
                onPointerDownLonRef.current = targetLonRef.current;
                onPointerDownLatRef.current = targetLatRef.current;
            } else if (event.touches.length === 2) {
                const dx = event.touches[0].clientX - event.touches[1].clientX;
                const dy = event.touches[0].clientY - event.touches[1].clientY;
                touchStartDistRef.current = Math.hypot(dx, dy);
            }
        };

        const onTouchMove = (event) => {
            if (event.touches.length === 1 && isUserInteractingRef.current) {
                const sensitivity = (currentFovRef.current / 75) * 0.18;
                targetLonRef.current =
                    (onPointerDownPointerXRef.current - event.touches[0].clientX) * sensitivity +
                    onPointerDownLonRef.current;
                targetLatRef.current =
                    (event.touches[0].clientY - onPointerDownPointerYRef.current) * sensitivity +
                    onPointerDownLatRef.current;
                targetLatRef.current = Math.max(-85, Math.min(85, targetLatRef.current));
            } else if (event.touches.length === 2) {
                const dx = event.touches[0].clientX - event.touches[1].clientX;
                const dy = event.touches[0].clientY - event.touches[1].clientY;
                const dist = Math.hypot(dx, dy);
                const factor = (touchStartDistRef.current - dist) * 0.08;
                targetFovRef.current = Math.max(minFovRef.current, Math.min(maxFovRef.current, targetFovRef.current + factor));
                touchStartDistRef.current = dist;
            }
        };

        const onTouchEnd = () => {
            handleInteractionEnd();
        };

        // Mouse Wheel Zoom
        const onWheel = (event) => {
            event.preventDefault();
            event.stopPropagation();
            const zoomFactor = event.deltaY * 0.04;
            targetFovRef.current = Math.max(minFovRef.current, Math.min(maxFovRef.current, targetFovRef.current + zoomFactor));
        };

        const domElement = renderer.domElement;
        domElement.addEventListener("pointerdown", onPointerDown);
        domElement.addEventListener("pointermove", onPointerMove);
        domElement.addEventListener("pointerup", onPointerUp);
        domElement.addEventListener("pointerleave", onPointerUp);
        domElement.addEventListener("touchstart", onTouchStart, { passive: true });
        domElement.addEventListener("touchmove", onTouchMove, { passive: true });
        domElement.addEventListener("touchend", onTouchEnd, { passive: true });
        domElement.addEventListener("wheel", onWheel, { passive: false });

        // Project 3D vector to 2D screen coordinates for Hotspots
        const updateHotspotsPosition = () => {
            const allPoints = hotspots || [];

            if (allPoints.length === 0 || !camera) {
                setHotspotPositions([]);
                return;
            }

            const positions = allPoints.map((hs) => {
                const isFloorHs = hs.id === "floor" || hs.type === "floor";
                const isWallHs = hs.id === "wall";
                // Floor and general wall indicators dynamically follow camera horizontal yaw so they never disappear on 360° rotation!
                const hsLon = isFloorHs || isWallHs ? lonRef.current : hs.lon;
                const hsLat = isFloorHs ? -36 : isWallHs ? 18 : hs.lat;

                const hsPhi = THREE.MathUtils.degToRad(90 - hsLat);
                const hsTheta = THREE.MathUtils.degToRad(hsLon);
                const vector = new THREE.Vector3(
                    450 * Math.sin(hsPhi) * Math.cos(hsTheta),
                    450 * Math.cos(hsPhi),
                    450 * Math.sin(hsPhi) * Math.sin(hsTheta)
                );

                const camSpaceVec = vector.clone().applyMatrix4(camera.matrixWorldInverse);
                const projected = vector.clone().project(camera);

                const isVisible = (isFloorHs || isWallHs)
                    ? true
                    : (camSpaceVec.z < 0 && Math.abs(projected.x) <= 1.05 && Math.abs(projected.y) <= 1.05);

                const x = (projected.x * 0.5 + 0.5) * container.clientWidth;
                const y = (-(projected.y * 0.5) + 0.5) * container.clientHeight;

                return {
                    ...hs,
                    x,
                    y,
                    isVisible,
                };
            });

            setHotspotPositions(positions);
        };

        // Animation Loop with Multi-Style Auto-Rotation & Delta Timing
        let lastFrameTime = performance.now();

        const animate = (timestamp) => {
            animFrameIdRef.current = requestAnimationFrame(animate);

            const now = timestamp || performance.now();
            const delta = Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.1);
            lastFrameTime = now;

            const timeSinceInteraction = now - lastUserInteractionTimeRef.current;
            const canAutoRotate = autoRotateRef.current && !isUserInteractingRef.current && timeSinceInteraction > 450;

            if (canAutoRotate) {
                const style = autoRotateStyleRef.current || "orbit";
                const speedMultiplier = Number(autoRotateSpeedRef.current) || 1;
                const baseSpeed = Number(rotationSpeedRef.current) || 0.08;
                const direction = autoRotateDirectionRef.current === -1 ? -1 : 1;

                // Base speed: 60fps * 0.08 = 4.8 degrees/second
                const degPerSec = 60 * baseSpeed * speedMultiplier;

                autoRotateTimeRef.current += delta;
                const t = autoRotateTimeRef.current;

                switch (style) {
                    case "wide": {
                        // Full Zoom-Out & Rotate: Expands camera to wide-angle panoramic view (FOV ~96) and rotates
                        const wideFov = Math.min(96, maxFovRef.current || 96);
                        if (Math.abs(targetFovRef.current - wideFov) > 0.5 && !isUserInteractingRef.current) {
                            targetFovRef.current = wideFov;
                        }
                        targetLonRef.current += degPerSec * direction * delta;
                        const balancedLat = Math.max(-20, Math.min(10, baseLatRef.current ?? -6));
                        targetLatRef.current = balancedLat;
                        break;
                    }
                    case "wave": {
                        // Continuous horizontal pan + gentle vertical sinusoidal wave (drone float)
                        targetLonRef.current += degPerSec * direction * delta;
                        const waveFreq = 0.65 * speedMultiplier;
                        const waveAmp = 12; // 12 deg tilt wave
                        const baseLat = Math.max(-50, Math.min(50, baseLatRef.current ?? 0));
                        targetLatRef.current = baseLat + Math.sin(t * waveFreq) * waveAmp;
                        break;
                    }
                    case "pendulum": {
                        // Smooth sinusoidal back-and-forth swing (110 deg total arc)
                        const swingFreq = 0.45 * speedMultiplier;
                        const swingAmp = 55;
                        targetLonRef.current = centerLonRef.current + Math.sin(t * swingFreq) * swingAmp * direction;
                        break;
                    }
                    case "tour": {
                        // Architectural Tour: pans 80 degrees, pauses with subtle ambient breathing, then advances
                        const travelDuration = 3.2 / Math.max(0.4, speedMultiplier);
                        const pauseDuration = 2.4;
                        const totalCycle = travelDuration + pauseDuration;
                        const elapsedInTour = (now - tourLastStepTimeRef.current) / 1000;

                        if (elapsedInTour < travelDuration) {
                            // Smooth cubic ease-in-out
                            const p = elapsedInTour / travelDuration;
                            const easeInOut = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
                            targetLonRef.current = tourWaypointRef.current + (80 * direction) * easeInOut;
                        } else if (elapsedInTour < totalCycle) {
                            // Pause phase: micro breathing drift
                            const pauseElapsed = elapsedInTour - travelDuration;
                            const microDrift = Math.sin(pauseElapsed * 1.5) * 1.0;
                            targetLonRef.current = tourWaypointRef.current + (80 * direction) + microDrift;
                        } else {
                            // Cycle complete: commit waypoint and restart next phase
                            tourWaypointRef.current = tourWaypointRef.current + (80 * direction);
                            tourLastStepTimeRef.current = now;
                        }
                        break;
                    }
                    case "spiral": {
                        // Helical scan: horizontal orbit + wide vertical sweep (floor to wall/ceiling inspection)
                        targetLonRef.current += degPerSec * direction * delta;
                        const scanFreq = 0.4 * speedMultiplier;
                        const midPitch = -5; // centered slightly downwards to capture floor tiles
                        const pitchRange = 21; // spans -26 deg (floor) to +16 deg (walls & ceiling)
                        targetLatRef.current = midPitch + Math.sin(t * scanFreq) * pitchRange;
                        break;
                    }
                    case "orbit":
                    default: {
                        // Classic continuous 360 orbit
                        targetLonRef.current += degPerSec * direction * delta;
                        break;
                    }
                }
            }

            lonRef.current += (targetLonRef.current - lonRef.current) * 0.12;
            latRef.current += (targetLatRef.current - latRef.current) * 0.12;

            latRef.current = Math.max(-85, Math.min(85, latRef.current));

            if (Math.abs(currentFovRef.current - targetFovRef.current) > 0.01) {
                currentFovRef.current += (targetFovRef.current - currentFovRef.current) * 0.15;
                camera.fov = currentFovRef.current;
                camera.updateProjectionMatrix();
            }

            const phi = THREE.MathUtils.degToRad(90 - latRef.current);
            const theta = THREE.MathUtils.degToRad(lonRef.current);

            const lookTarget = new THREE.Vector3();
            lookTarget.x = 500 * Math.sin(phi) * Math.cos(theta);
            lookTarget.y = 500 * Math.cos(phi);
            lookTarget.z = 500 * Math.sin(phi) * Math.sin(theta);

            camera.lookAt(lookTarget);

            renderer.render(scene, camera);

            updateHotspotsPosition();
            onYawChange(lonRef.current);
        };

        animate();

        let resizeRafId = null;
        let lastWidth = initWidth;
        let lastHeight = initHeight;

        const handleResize = () => {
            if (resizeRafId) cancelAnimationFrame(resizeRafId);
            resizeRafId = requestAnimationFrame(() => {
                if (!container || !renderer || !camera) return;
                const width = container.clientWidth || window.innerWidth;
                const height = container.clientHeight || window.innerHeight;
                if (width > 0 && height > 0 && (Math.abs(width - lastWidth) > 1 || Math.abs(height - lastHeight) > 1)) {
                    lastWidth = width;
                    lastHeight = height;
                    camera.aspect = width / height;
                    camera.updateProjectionMatrix();
                    renderer.setSize(width, height, false);
                }
            });
        };

        window.addEventListener("resize", handleResize);
        const resizeObserver = new ResizeObserver(() => {
            handleResize();
        });
        if (container) {
            resizeObserver.observe(container);
        }
        handleResize();

        onViewerReady({
            zoomIn: (step = 10) => {
                targetFovRef.current = Math.max(minFovRef.current, targetFovRef.current - step);
            },
            zoomOut: (step = 12) => {
                targetFovRef.current = Math.min(maxFovRef.current, targetFovRef.current + step);
            },
            resetView: () => {
                targetFovRef.current = 52;
                targetLatRef.current = initialLat;
                targetLonRef.current = initialLon;
            },
            setYaw: (yaw) => {
                targetLonRef.current = yaw;
            },
            lookAt: (lon, lat) => {
                targetLonRef.current = lon;
                if (lat !== undefined) targetLatRef.current = lat;
            },
            takeScreenshot: async (options = {}) => {
                const isFullView = options.fullView !== false; // Default true for full panoramic room view!

                // Save current live screen states
                const savedWidth = container.clientWidth || window.innerWidth;
                const savedHeight = container.clientHeight || window.innerHeight;
                const savedAspect = camera.aspect;
                const savedFov = camera.fov;
                const savedPixelRatio = renderer.getPixelRatio();

                // Target high-definition resolution (Full View 1920x1080 default, or 4K/custom)
                const width = options.width || (options.resolution === "4k" ? 3840 : 1920);
                const height = options.height || (options.resolution === "4k" ? 2160 : 1080);

                // Compute exact lookTarget vector so orientation is 100% locked during screenshot
                const phi = THREE.MathUtils.degToRad(90 - latRef.current);
                const theta = THREE.MathUtils.degToRad(lonRef.current);
                const lookTarget = new THREE.Vector3(
                    500 * Math.sin(phi) * Math.cos(theta),
                    500 * Math.cos(phi),
                    500 * Math.sin(phi) * Math.sin(theta)
                );

                if (isFullView) {
                    // Full room architectural perspective:
                    // 16:9 widescreen landscape with wide field-of-view capturing all walls and floor
                    const exportFov = options.fov || Math.max(camera.fov, 95);

                    renderer.setPixelRatio(1);
                    renderer.setSize(width, height, false);
                    camera.aspect = width / height;
                    camera.fov = exportFov;
                    camera.updateProjectionMatrix();
                    camera.lookAt(lookTarget);

                    // Render high-res full view
                    renderer.render(scene, camera);
                } else {
                    camera.lookAt(lookTarget);
                    renderer.render(scene, camera);
                }

                const webglCanvas = renderer.domElement;

                // Create offscreen composite canvas
                const exportCanvas = document.createElement("canvas");
                exportCanvas.width = width;
                exportCanvas.height = height;
                const ctx = exportCanvas.getContext("2d");

                // Draw the 3D WebGL scene onto 2D canvas
                ctx.drawImage(webglCanvas, 0, 0, width, height);

                // Watermark settings matching 2D Commercial visualizer
                const wm = options.watermark !== undefined ? options.watermark : { enabled: true, brand: " POWERED BY TILEVERZ " };

                if (wm.enabled !== false) {
                    const scaleFactor = Math.max(0.8, Math.min(2.5, width / 1920));
                    const paddingX = Math.round(18 * scaleFactor);
                    const paddingY = Math.round(10 * scaleFactor);
                    const boxMargin = Math.round(28 * scaleFactor);
                    const borderRadius = Math.round(10 * scaleFactor);
                    const fontSize = Math.round(14 * scaleFactor);

                    const brandText = (wm.text || wm.brand || " POWERED BY TILEVERZ ").toUpperCase();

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
                    if (typeof ctx.roundRect === "function") {
                        ctx.roundRect(boxX, boxY, boxWidth, boxHeight, borderRadius);
                    } else {
                        ctx.rect(boxX, boxY, boxWidth, boxHeight);
                    }
                    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
                    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
                    ctx.shadowBlur = Math.round(12 * scaleFactor);
                    ctx.shadowOffsetY = Math.round(4 * scaleFactor);
                    ctx.fill();

                    // Subtle border
                    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
                    ctx.lineWidth = Math.max(1, Math.round(1.2 * scaleFactor));
                    ctx.stroke();

                    ctx.shadowColor = "transparent";

                    // Accent brand indicator dot
                    const dotX = boxX + paddingX + dotSize;
                    const dotY = boxY + boxHeight / 2;
                    ctx.beginPath();
                    ctx.arc(dotX, dotY, dotSize, 0, Math.PI * 2);
                    ctx.fillStyle = "#38bdf8";
                    ctx.fill();

                    // Brand text - crisp white
                    ctx.fillStyle = "#ffffff";
                    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
                    ctx.textBaseline = "middle";
                    ctx.fillText(brandText, dotX + dotSize + dotGap, dotY);

                    ctx.restore();
                }

                // Restore live renderer and camera back to on-screen size
                if (isFullView) {
                    renderer.setPixelRatio(savedPixelRatio);
                    renderer.setSize(savedWidth, savedHeight, false);
                    camera.aspect = savedWidth / Math.max(1, savedHeight);
                    camera.fov = savedFov;
                    camera.updateProjectionMatrix();
                    camera.lookAt(lookTarget);
                    renderer.render(scene, camera);
                }

                // Trigger browser file download with universal blob / dataUrl fallback
                const roomTitle = (options.roomName || "3D-Room").replace(/[^a-zA-Z0-9_-]/g, "_");
                const filename = `${roomTitle}_FullView_${width}x${height}_${Date.now()}.png`;

                await new Promise((resolve) => {
                    if (exportCanvas.toBlob) {
                        exportCanvas.toBlob((blob) => {
                            if (blob) {
                                const blobUrl = URL.createObjectURL(blob);
                                const link = document.createElement("a");
                                link.href = blobUrl;
                                link.download = filename;
                                link.style.display = "none";
                                document.body.appendChild(link);
                                link.click();
                                setTimeout(() => {
                                    if (document.body.contains(link)) document.body.removeChild(link);
                                    URL.revokeObjectURL(blobUrl);
                                    resolve();
                                }, 300);
                            } else {
                                const dataUrl = exportCanvas.toDataURL(options.format || "image/png");
                                const link = document.createElement("a");
                                link.href = dataUrl;
                                link.download = filename;
                                link.style.display = "none";
                                document.body.appendChild(link);
                                link.click();
                                setTimeout(() => {
                                    if (document.body.contains(link)) document.body.removeChild(link);
                                    resolve();
                                }, 300);
                            }
                        }, options.format || "image/png");
                    } else {
                        const dataUrl = exportCanvas.toDataURL(options.format || "image/png");
                        const link = document.createElement("a");
                        link.href = dataUrl;
                        link.download = filename;
                        link.style.display = "none";
                        document.body.appendChild(link);
                        link.click();
                        setTimeout(() => {
                            if (document.body.contains(link)) document.body.removeChild(link);
                            resolve();
                        }, 300);
                    }
                });

                return {
                    success: true,
                    width,
                    height,
                    filename,
                };
            },
        });

        return () => {
            window.removeEventListener("resize", handleResize);
            resizeObserver.disconnect();
            if (resizeRafId) {
                cancelAnimationFrame(resizeRafId);
            }

            if (animFrameIdRef.current) {
                cancelAnimationFrame(animFrameIdRef.current);
            }

            domElement.removeEventListener("pointerdown", onPointerDown);
            domElement.removeEventListener("pointermove", onPointerMove);
            domElement.removeEventListener("pointerup", onPointerUp);
            domElement.removeEventListener("pointerleave", onPointerUp);
            domElement.removeEventListener("touchstart", onTouchStart);
            domElement.removeEventListener("touchmove", onTouchMove);
            domElement.removeEventListener("touchend", onTouchEnd);
            domElement.removeEventListener("wheel", onWheel);

            renderer.dispose();
            geometry.dispose();
            material.dispose();

            if (container.contains(domElement)) {
                container.removeChild(domElement);
            }
        };
    }, [panoramaUrl]);

    return (
        <div
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                flex: "1 1 0%",
                minHeight: 0,
                minWidth: 0,
                overflow: "hidden",
                background: "#020617",
            }}
        >
            <div
                ref={containerRef}
                style={{
                    width: "100%",
                    height: "100%",
                    overflow: "hidden",
                    cursor: isUserInteractingRef.current ? "grabbing" : "grab",
                    touchAction: "none",
                }}
            />

            {/* Loading Overlay */}
            {isLoading && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        zIndex: 20,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "rgba(2, 6, 23, 0.85)",
                        backdropFilter: "blur(12px)",
                    }}
                >
                    <div
                        style={{
                            width: "48px",
                            height: "48px",
                            border: "4px solid rgba(56, 189, 248, 0.2)",
                            borderTopColor: "#38bdf8",
                            borderRadius: "50%",
                            animation: "spin 1s linear infinite",
                            marginBottom: "12px",
                        }}
                    />
                    <p style={{ color: "#ffffff", fontSize: "15px", fontWeight: 700, letterSpacing: "0.02em" }}>
                        Loading 3D Space...
                    </p>
                    <p style={{ color: "#38bdf8", fontSize: "11px", marginTop: "4px", fontFamily: "monospace" }}>
                        Photorealistic 360° Material Tour
                    </p>
                </div>
            )}

            {/* Interactive Hotspots / Surface Indicators */}
            {showHotspots &&
                hotspotPositions.map((hs) => {
                    if (!hs.isVisible) return null;
                    const isTarget =
                        (activeSurfaceTarget === "wall" && (hs.type === "wall" || hs.id === "wall")) ||
                        (activeSurfaceTarget === "floor" && (hs.type === "floor" || hs.id === "floor"));
                    const isFloor = hs.type === "floor" || hs.id === "floor";

                    return (
                        <div
                            key={hs.id}
                            style={{
                                position: "absolute",
                                left: `${hs.x}px`,
                                top: `${hs.y}px`,
                                transform: "translate(-50%, -50%)",
                                zIndex: 10,
                                cursor: "pointer",
                                userSelect: "none",
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                onHotspotClick(hs);
                            }}
                            title={`Click to edit ${hs.title || hs.label || hs.id}`}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: isFloor ? "column-reverse" : "column",
                                    alignItems: "center",
                                    gap: "3px",
                                    transition: "transform 0.15s ease",
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "scale(1.12)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "scale(1.0)";
                                }}
                            >
                                {/* Text Pill */}
                                <div
                                    style={{
                                        padding: "3px 11px",
                                        borderRadius: "999px",
                                        fontSize: "11.5px",
                                        fontWeight: 800,
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        textTransform: "capitalize",
                                        background: isTarget ? "#000F45" : "rgba(11, 19, 41, 0.90)",
                                        border: isTarget ? "1.5px solid #38bdf8" : "1.5px solid rgba(255, 255, 255, 0.40)",
                                        color: isTarget ? "#38bdf8" : "#ffffff",
                                        boxShadow: isTarget
                                            ? "0 0 16px rgba(56, 189, 248, 0.65), 0 6px 18px rgba(0, 0, 0, 0.6)"
                                            : "0 6px 16px rgba(0, 0, 0, 0.5)",
                                        backdropFilter: "blur(10px)",
                                        whiteSpace: "nowrap",
                                        letterSpacing: "0.02em",
                                    }}
                                >
                                    {hs.icon && <span style={{ fontSize: "12px" }}>{hs.icon}</span>}
                                    <span>{hs.label || hs.id}</span>
                                </div>

                                {/* Edit Icon Button */}
                                <div
                                    style={{
                                        width: "28px",
                                        height: "28px",
                                        borderRadius: "8px",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        background: isTarget ? "#000F45" : "rgba(11, 19, 41, 0.90)",
                                        border: isTarget ? "1.5px solid #38bdf8" : "1.5px solid rgba(255, 255, 255, 0.40)",
                                        color: isTarget ? "#38bdf8" : "#ffffff",
                                        boxShadow: isTarget
                                            ? "0 0 16px rgba(56, 189, 248, 0.65), 0 6px 18px rgba(0, 0, 0, 0.6)"
                                            : "0 6px 16px rgba(0, 0, 0, 0.5)",
                                        backdropFilter: "blur(10px)",
                                    }}
                                >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 20h9" />
                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                    );
                })}
        </div>
    );
}
