import React, { useRef, useState, useEffect, useCallback, Suspense, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, Html } from "@react-three/drei";
import CombinedScene, {
    calculateMeshArea,
    calculateFloorDimensions,
} from "../../components/RoomModel";
import * as THREE from "three";
import DesignModal from "../../components/DesignModal";
import ModelErrorBoundary from "../../components/ModelErrorBoundary";
import { getTextureLoader, resolveDesignUrl } from "../../utils/assetLoader";
import { assetUrl } from "../../config/assets";

const MESH_TYPE_MAP = {
    Cube017: "floor",
    Cube022: "wall",
    Cube001: "sofa",
    Cube012: "curtain",
    "G-__556050": "curtain",
};

const getMeshType = (mesh) => {
    if (!mesh) return null;
    const meshName = mesh.name;
    // Check map first
    if (MESH_TYPE_MAP[meshName]) return MESH_TYPE_MAP[meshName];

    // Fallback to smart detection
    const name = meshName.toLowerCase();

    // Explicit keywords
    if (name.includes("floor") || name.includes("ground") || name.includes("tile") || name.includes("marble") || name.includes("carpet") || name === "plane" || name.includes("base_") || name.includes("stair") || name.includes("step") || name.includes("tread") || name.includes("riser")) return "floor";
    if (name.includes("ceiling") || name.includes("roof") || name.includes("top") || name.includes("top_surface")) return "ceiling";
    if (name.includes("wall") || name.includes("surface") || name.includes("panel") || name.startsWith("wall_")) return "wall";
    // Generic cubes are often walls, but we should be careful
    if (name.includes("cube") || name.startsWith("object_")) return "wall";
    if (name.includes("sofa") || name.includes("couch") || name.includes("chair") || name.includes("furniture")) return "sofa";
    if (name.includes("curtain") || name.includes("blind") || name.includes("fabric") || name.includes("window")) return "curtain";

    // Geometry-based fallback using world bounding box (works for any model/scale/rotation)
    if (mesh.geometry) {
        mesh.updateWorldMatrix(true, false);
        const box = new THREE.Box3().setFromObject(mesh);
        const size = new THREE.Vector3();
        box.getSize(size);
        const minDim = Math.min(size.x, size.y, size.z);
        const maxDim = Math.max(size.x, size.y, size.z);
        const center = new THREE.Vector3();
        box.getCenter(center);

        // Flat horizontal surface (Y is smallest dimension) = floor or ceiling
        if (size.y <= minDim * 1.5 && size.y < maxDim * 0.5) {
            if (center.y > 2.0) return "ceiling";
            return "floor";
        }
        // Also: local-space thin horizontal slab (for models where world box is rotated)
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const localBox = mesh.geometry.boundingBox;
        const ly = localBox.max.y - localBox.min.y;
        const lx = localBox.max.x - localBox.min.x;
        const lz = localBox.max.z - localBox.min.z;
        if (ly < 0.5 && (lx > 0.3 || lz > 0.3)) {
            if (center.y > 2.0) return "ceiling";
            return "floor";
        }

        // Tall vertical (Y is largest, or X/Z is smallest) = wall
        if (size.y > size.x * 1.2 && size.y > size.z * 1.2) return "wall";
        if (size.x < 0.4 || size.z < 0.4) return "wall";
    }

    return null;
};

function MeshSelector({ onSelect, onFloorMeshFound }) {
    const { gl, camera, scene } = useThree();

    useEffect(() => {
        setTimeout(() => {
            scene.traverse((object) => {
                if (object.isMesh && getMeshType(object) === "floor") {
                    const floorArea = calculateMeshArea(object);
                    const floorDimensions = calculateFloorDimensions(object);
                    if (onFloorMeshFound) {
                        onFloorMeshFound(object, floorArea, floorDimensions);
                    }
                }
            });
        }, 1000);
    }, [scene, onFloorMeshFound]);

    useEffect(() => {
        const handleClick = (event) => {
            const rect = gl.domElement.getBoundingClientRect();
            const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            const mouse = new THREE.Vector2(x, y);
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(scene.children, true);
            if (intersects.length > 0) {
                const mesh = intersects[0].object;
                if (onSelect) onSelect(mesh);
            }
        };
        gl.domElement.addEventListener("click", handleClick);
        return () => gl.domElement.removeEventListener("click", handleClick);
    }, [gl, camera, scene, onSelect]);

    return null;
}

function SceneBoundsTracker({ onBoundsCalculated }) {
    const { scene } = useThree();
    useEffect(() => {
        const calculate = () => {
            const box = new THREE.Box3();
            scene.traverse(obj => {
                if (obj.isMesh && obj.visible && obj.geometry) {
                    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
                    const b = obj.geometry.boundingBox.clone();
                    obj.updateWorldMatrix(true, false);
                    b.applyMatrix4(obj.matrixWorld);
                    box.union(b);
                }
            });
            if (!box.isEmpty()) onBoundsCalculated(box);
        };
        const t = setTimeout(calculate, 1000);
        return () => clearTimeout(t);
    }, [scene, onBoundsCalculated]);
    return null;
}

const textureLoader = getTextureLoader();

const DEFAULT_MODEL_PATH = '/3Dmodels/room.glb';

// Notifies parent when model finishes loading inside Suspense
function ModelLoadedNotifier({ onReady }) {
    useEffect(() => { onReady?.(); }, [onReady]);
    return null;
}

const VisualizerEngine = ({ modelPath, onModelReady, onModelError }) => {
    const path = modelPath || DEFAULT_MODEL_PATH;
    const cameraPosition = [0, 1.6, 0];
    const [modelStatus, setModelStatus] = useState('checking'); // 'checking' | 'valid' | 'error'
    const [errorMsg, setErrorMsg] = useState('');
    const [retryCount, setRetryCount] = useState(0);
    const [modal, setModal] = useState({ open: false, mesh: null, meshType: null });
    const [floorArea, setFloorArea] = useState(null);
    const [floorDimensions, setFloorDimensions] = useState({ width: 0, length: 0 });
    const [debugInfo, setDebugInfo] = useState(null);

    // Persist settings per mesh type
    const [persistedSettings, setPersistedSettings] = useState({
        floor: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null, rowCount: 4 } },
        wall: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } },
        sofa: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } },
        curtain: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } }
    });

    // Reset settings when model changes
    useEffect(() => {
        setPersistedSettings({
            floor: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null, rowCount: 4 } },
            wall: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } },
            sofa: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } },
            curtain: { designs: [], settings: { layout: 'straight', groutSize: 0, groutColor: '#808080', solidColor: null } }
        });
        setDebugInfo(null);
        setFloorArea(null);
    }, [path]);

    // Pre-validate model URL before rendering Canvas
    useEffect(() => {
        setModelStatus('checking');
        setErrorMsg('');
        const url = assetUrl(path);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        fetch(url, { method: 'HEAD', signal: controller.signal })
            .then(res => {
                clearTimeout(timeout);
                if (res.ok) {
                    setModelStatus('valid');
                } else {
                    setModelStatus('error');
                    setErrorMsg(`Model not found (HTTP ${res.status})`);
                    onModelError?.({ message: `Model not found: ${path}` });
                }
            })
            .catch(err => {
                clearTimeout(timeout);
                if (err.name === 'AbortError') {
                    // Timeout or component unmounted — try to load anyway
                    setModelStatus('valid');
                    return;
                }
                // Network error — try to load anyway (server may not support HEAD)
                setModelStatus('valid');
            });

        return () => { clearTimeout(timeout); controller.abort(); };
    }, [path, retryCount, onModelError]);

    const lastSelectedMesh = useRef(null);
    const UNITS_CONVERSION = 3.28084;

    const handleFloorMeshFound = (mesh, area, dimensions) => {
        const rawArea = area;
        const rawDimensions = dimensions;
        const areaInFeet = rawArea * UNITS_CONVERSION * UNITS_CONVERSION;
        const dimensionsInFeet = {
            width: rawDimensions.width * UNITS_CONVERSION,
            length: rawDimensions.length * UNITS_CONVERSION,
        };
        setFloorArea(areaInFeet);
        setFloorDimensions(dimensionsInFeet);
    };

    const handleSelect = useCallback((mesh) => {
        const meshType = getMeshType(mesh) || "floor";
        setModal({ open: true, mesh, meshType });
        lastSelectedMesh.current = mesh;
    }, []);

    const handleApplyDesign = useCallback((designs, settings) => {
        if (!lastSelectedMesh.current) return;
        const meshType = getMeshType(lastSelectedMesh.current) || "floor";
        const designList = Array.isArray(designs) ? designs : [designs];

        // Save settings for this mesh type
        setPersistedSettings(prev => ({
            ...prev,
            [meshType]: { designs: designList, settings }
        }));

        // Handle Solid Color
        if (settings.solidColor) {
            const materialProps = { color: settings.solidColor };
            if (meshType === "floor") {
                const geometry = lastSelectedMesh.current.geometry.clone();
                const topMaterial = new THREE.MeshPhysicalMaterial({
                    ...materialProps,
                    metalness: 0.05,
                    roughness: 0.06,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.06,
                    reflectivity: 1.0,
                    envMapIntensity: 2.5,
                    ior: 1.52,
                });
                const sideMaterial = new THREE.MeshPhysicalMaterial({
                    color: "#aaaaaa",
                    metalness: 0.05,
                    roughness: 0.1,
                    clearcoat: 0.8,
                    clearcoatRoughness: 0.1,
                    reflectivity: 0.9,
                    envMapIntensity: 2.0,
                });
                const newMesh = new THREE.Mesh(geometry, [topMaterial, sideMaterial]);
                newMesh.position.copy(lastSelectedMesh.current.position);
                newMesh.rotation.copy(lastSelectedMesh.current.rotation);
                newMesh.scale.copy(lastSelectedMesh.current.scale);
                newMesh.name = lastSelectedMesh.current.name;
                newMesh.castShadow = lastSelectedMesh.current.castShadow;
                newMesh.receiveShadow = lastSelectedMesh.current.receiveShadow;

                if (lastSelectedMesh.current.parent) {
                    lastSelectedMesh.current.parent.add(newMesh);
                    lastSelectedMesh.current.parent.remove(lastSelectedMesh.current);
                    lastSelectedMesh.current = newMesh;
                }
            } else {
                let extraProps = {};
                if (meshType === "wall") {
                    extraProps.metalness = 0.05;
                    extraProps.roughness = 0.06;
                    extraProps.clearcoat = 1.0;
                    extraProps.clearcoatRoughness = 0.06;
                    extraProps.reflectivity = 1.0;
                    extraProps.envMapIntensity = 2.5;
                    extraProps.ior = 1.52;
                }
                else if (meshType === "sofa") { extraProps.metalness = 0.1; extraProps.roughness = 0.8; }
                else if (meshType === "curtain") {
                    extraProps.metalness = 0; extraProps.roughness = 1;
                    extraProps.transparent = true; extraProps.side = THREE.DoubleSide; extraProps.opacity = 0.95;
                }
                lastSelectedMesh.current.material = new THREE.MeshPhysicalMaterial({ ...materialProps, ...extraProps });
                lastSelectedMesh.current.material.needsUpdate = true;
            }
            return;
        }

        // Handle Pattern/Tiles
        if (designList.length === 0) return;

        // Load all textures (CDN-ready URLs, max 2048px)
        const loadTextures = designList.map(design =>
            new Promise((resolve, reject) => {
                const url = resolveDesignUrl(design.image);
                textureLoader.load(url || design.image, (tex) => {
                    if (tex.image.complete) resolve(tex);
                    else {
                        tex.image.onload = () => resolve(tex);
                        tex.image.onerror = reject;
                        // tex.image.src = tex.image.src; // Trigger load - removed to fix lint
                    }
                }, undefined, reject);
            })
        );

        Promise.all(loadTextures).then((textures) => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");

            const baseWidth = textures[0].image.width;
            const baseHeight = textures[0].image.height;
            const grout = settings.groutSize;

            // Determine canvas size based on pattern
            let patternUnitWidth = baseWidth;
            let patternUnitHeight = baseHeight;

            if (settings.layout === 'brick') {
                patternUnitWidth = baseWidth;
                patternUnitHeight = baseHeight * 2;
            } else if (settings.layout === 'herringbone') {
                patternUnitWidth = baseHeight * 2;
                patternUnitHeight = baseHeight * 2;
            } else if (settings.layout === 'basketweave') {
                patternUnitWidth = baseWidth * 2;
                patternUnitHeight = baseHeight * 2;
            } else if (settings.layout === 'random') {
                patternUnitWidth = baseWidth * 4;
                patternUnitHeight = baseHeight * 4;
            } else if (settings.layout === 'diagonal') {
                patternUnitWidth = baseWidth;
                patternUnitHeight = baseHeight;
            } else if (settings.layout === 'row') {
                patternUnitWidth = baseWidth;
                patternUnitHeight = baseHeight * textures.length;
            } else if (settings.layout === 'column') {
                patternUnitWidth = baseWidth * textures.length;
                patternUnitHeight = baseHeight;
            } else if (settings.layout === 'grid') {
                patternUnitWidth = baseWidth * textures.length;
                patternUnitHeight = baseHeight * textures.length;
            } else {
                // straight (fallback)
                patternUnitWidth = baseWidth * textures.length;
                patternUnitHeight = baseHeight;
            }

            canvas.width = patternUnitWidth;
            canvas.height = patternUnitHeight;

            // Fill grout color background
            ctx.fillStyle = settings.groutColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const drawTile = (tex, x, y, w, h, rotation = 0) => {
                ctx.save();
                ctx.translate(x + w / 2, y + h / 2);
                ctx.rotate(rotation);
                // Adjust for grout
                ctx.drawImage(tex.image, -w / 2 + grout / 2, -h / 2 + grout / 2, w - grout, h - grout);
                ctx.restore();
            };

            if (settings.layout === 'brick') {
                drawTile(textures[0], 0, 0, baseWidth, baseHeight);
                const tex2 = textures[1] || textures[0];
                drawTile(tex2, -baseWidth / 2, baseHeight, baseWidth, baseHeight);
                drawTile(tex2, baseWidth / 2, baseHeight, baseWidth, baseHeight);
            } else if (settings.layout === 'herringbone') {
                ctx.save();
                ctx.translate(canvas.width / 2, canvas.height / 2);
                ctx.rotate(Math.PI / 4);
                const size = baseHeight;
                drawTile(textures[0], -size, -size / 2, size, size * 2);
                drawTile(textures[1] || textures[0], 0, -size, size * 2, size);
                ctx.restore();
            } else if (settings.layout === 'basketweave') {
                const tex = textures;
                drawTile(tex[0], 0, 0, baseWidth / 2, baseHeight);
                drawTile(tex[0], baseWidth / 2, 0, baseWidth / 2, baseHeight);
                drawTile(tex[1] || tex[0], baseWidth, 0, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], baseWidth, baseHeight / 2, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], 0, baseHeight, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], 0, baseHeight * 1.5, baseWidth, baseHeight / 2);
                drawTile(tex[0], baseWidth, baseHeight, baseWidth / 2, baseHeight);
                drawTile(tex[0], baseWidth * 1.5, baseHeight, baseWidth / 2, baseHeight);
            } else if (settings.layout === 'random') {
                for (let i = 0; i < 4; i++) {
                    for (let j = 0; j < 4; j++) {
                        const tex = textures[Math.floor(Math.random() * textures.length)];
                        drawTile(tex, i * baseWidth, j * baseHeight, baseWidth, baseHeight);
                    }
                }
            } else if (settings.layout === 'diagonal') {
                ctx.save();
                ctx.translate(canvas.width / 2, canvas.height / 2);
                ctx.rotate(Math.PI / 4);
                drawTile(textures[0], -baseWidth / 2, -baseHeight / 2, baseWidth, baseHeight);
                ctx.restore();
            } else if (settings.layout === 'row') {
                // Proportional Ratio Vertical Sectioning
                const tileWeights = designList.map(d => settings.tileSpans?.[d.name]?.weight || 1);
                const totalWeight = tileWeights.reduce((a, b) => a + b, 0);

                let currentY = canvas.height;
                textures.forEach((tex, i) => {
                    const weight = tileWeights[i];
                    const h = (weight / totalWeight) * canvas.height;
                    currentY -= h;
                    drawTile(tex, 0, currentY, canvas.width, h);
                });
            } else if (settings.layout === 'column') {
                // Proportional Ratio Horizontal Sectioning
                const tileWeights = designList.map(d => settings.tileSpans?.[d.name]?.weight || 1);
                const totalWeight = tileWeights.reduce((a, b) => a + b, 0);

                let currentX = 0;
                textures.forEach((tex, i) => {
                    const weight = tileWeights[i];
                    const w = (weight / totalWeight) * canvas.width;
                    drawTile(tex, currentX, 0, w, canvas.height);
                    currentX += w;
                });
            } else if (settings.layout === 'grid') {
                const n = textures.length;
                for (let r = 0; r < n; r++) {
                    for (let c = 0; c < n; c++) {
                        const texIndex = (r + c) % n;
                        drawTile(textures[texIndex], c * baseWidth, r * baseHeight, baseWidth, baseHeight);
                    }
                }
            } else {
                textures.forEach((tex, index) => {
                    drawTile(tex, index * baseWidth, 0, baseWidth, baseHeight);
                });
            }

            const borderedTexture = new THREE.CanvasTexture(canvas);
            borderedTexture.colorSpace = THREE.SRGBColorSpace;

            const primaryDesign = designList[0];

            if (meshType === "floor" && primaryDesign.dimensions && floorDimensions.width > 0) {
                borderedTexture.wrapS = THREE.RepeatWrapping;
                borderedTexture.wrapT = THREE.RepeatWrapping;
                const patternWidthInFeet = (canvas.width / baseWidth) * primaryDesign.dimensions.width;
                const patternHeightInFeet = (canvas.height / baseHeight) * primaryDesign.dimensions.height;

                const repeatX = floorDimensions.width / patternWidthInFeet;
                const repeatY = floorDimensions.length / patternHeightInFeet;

                borderedTexture.repeat.set(repeatX, repeatY);
                borderedTexture.offset.set(0, 0);

                const actualTiles = (floorDimensions.width / primaryDesign.dimensions.width) * (floorDimensions.length / primaryDesign.dimensions.height);
                setDebugInfo({
                    repeatX: repeatX,
                    repeatY: repeatY,
                    floorWidth: floorDimensions.width,
                    floorLength: floorDimensions.length,
                    tileWidth: primaryDesign.dimensions.width,
                    tileHeight: primaryDesign.dimensions.height,
                    tilesNeeded: Math.ceil(actualTiles),
                    totalArea: floorArea,
                    tilesArea: actualTiles * (primaryDesign.dimensions.width * primaryDesign.dimensions.height),
                    unitType: "feet",
                });
            } else if (meshType === "wall" && settings.singlePatternMode && primaryDesign.dimensions) {
                // Mode 2 — Single Pattern: no tiling, one pattern centered at real size
                borderedTexture.wrapS = THREE.ClampToEdgeWrapping;
                borderedTexture.wrapT = THREE.ClampToEdgeWrapping;
                const mesh = lastSelectedMesh.current;
                const box = new THREE.Box3().setFromObject(mesh);
                const size = new THREE.Vector3();
                box.getSize(size);
                const wallWidthM = Math.max(size.x, size.z);
                const wallHeightM = size.y;
                const wallWidthFeet = Math.max(0.001, wallWidthM * UNITS_CONVERSION);
                const wallHeightFeet = Math.max(0.001, wallHeightM * UNITS_CONVERSION);
                const tileWidth = primaryDesign.dimensions.width || 2;
                const tileHeight = primaryDesign.dimensions.height || 2;
                const scaleX = Math.min(1, tileWidth / wallWidthFeet);
                const scaleY = Math.min(1, tileHeight / wallHeightFeet);
                borderedTexture.repeat.set(scaleX, scaleY);
                borderedTexture.offset.set(0.5 - scaleX / 2, 0.5 - scaleY / 2);
            } else {
                // Mode 1 — Repeating pattern: row/column counts (no clamp; full UV 0–1)
                borderedTexture.wrapS = THREE.RepeatWrapping;
                borderedTexture.wrapT = THREE.RepeatWrapping;
                const columns = Math.max(1, Math.round(settings.columnCount || 1));
                const rows = Math.max(1, Math.round(settings.rowCount || 1));
                // Use exact repeat so N rows/columns fit in 0–1 UV; avoid span division that can clip last row
                borderedTexture.repeat.set(columns, rows);
                borderedTexture.offset.set(0, 0);
            }

            if (meshType === "floor") {
                const geometry = lastSelectedMesh.current.geometry.clone();
                const topMaterial = new THREE.MeshPhysicalMaterial({
                    map: borderedTexture,
                    color: "#ffffff",
                    metalness: 0.05,
                    roughness: 0.06,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.06,
                    reflectivity: 1.0,
                    envMapIntensity: 2.5,
                    ior: 1.52,
                });
                const sideMaterial = new THREE.MeshPhysicalMaterial({
                    color: "#aaaaaa",
                    metalness: 0.05,
                    roughness: 0.1,
                    clearcoat: 0.8,
                    clearcoatRoughness: 0.1,
                    reflectivity: 0.9,
                    envMapIntensity: 2.0,
                });

                // Ensure normals exist (e.g. for some GLB exports)
                if (!geometry.attributes.normal) geometry.computeVertexNormals();
                // Support non-indexed geometry (e.g. BeigeMeetingRoom_2.glb)
                if (!geometry.index) {
                    const pos = geometry.attributes.position;
                    const indices = [];
                    for (let i = 0; i < pos.count; i++) indices.push(i);
                    geometry.setIndex(indices);
                }

                geometry.clearGroups();
                const normals = geometry.attributes.normal;
                const index = geometry.index;
                const topFaces = [];
                const sideFaces = [];

                for (let i = 0; i < index.count; i += 3) {
                    const a = index.getX(i);
                    const b = index.getX(i + 1);
                    const c = index.getX(i + 2);
                    const faceNormal = new THREE.Vector3()
                        .fromBufferAttribute(normals, a)
                        .add(new THREE.Vector3().fromBufferAttribute(normals, b))
                        .add(new THREE.Vector3().fromBufferAttribute(normals, c))
                        .divideScalar(3);

                    if (faceNormal.y > 0.5) topFaces.push(i / 3);
                    else sideFaces.push(i / 3);
                }

                if (topFaces.length > 0) geometry.addGroup(topFaces[0] * 3, topFaces.length * 3, 0);
                if (sideFaces.length > 0) geometry.addGroup(sideFaces[0] * 3, sideFaces.length * 3, 1);

                const newMesh = new THREE.Mesh(geometry, [topMaterial, sideMaterial]);
                newMesh.position.copy(lastSelectedMesh.current.position);
                newMesh.rotation.copy(lastSelectedMesh.current.rotation);
                newMesh.scale.copy(lastSelectedMesh.current.scale);
                newMesh.name = lastSelectedMesh.current.name;
                newMesh.castShadow = lastSelectedMesh.current.castShadow;
                newMesh.receiveShadow = lastSelectedMesh.current.receiveShadow;

                if (lastSelectedMesh.current.parent) {
                    lastSelectedMesh.current.parent.add(newMesh);
                    lastSelectedMesh.current.parent.remove(lastSelectedMesh.current);
                    lastSelectedMesh.current = newMesh;
                }
            } else {
                let materialProps = { map: borderedTexture, color: "#ffffff" };
                if (meshType === "wall") {
                    materialProps.metalness = 0.05;
                    materialProps.roughness = 0.06;
                    materialProps.clearcoat = 1.0;
                    materialProps.clearcoatRoughness = 0.06;
                    materialProps.reflectivity = 1.0;
                    materialProps.envMapIntensity = 2.5;
                    materialProps.ior = 1.52;
                }
                else if (meshType === "sofa") { materialProps.metalness = 0.1; materialProps.roughness = 0.8; }
                else if (meshType === "curtain") {
                    materialProps.metalness = 0; materialProps.roughness = 1;
                    materialProps.transparent = true; materialProps.side = THREE.DoubleSide; materialProps.opacity = 0.95;
                }
                lastSelectedMesh.current.material = new THREE.MeshPhysicalMaterial(materialProps);
                lastSelectedMesh.current.material.needsUpdate = true;
            }
        }).catch(err => {
            console.error("Error loading textures for pattern:", err);
        });
    }, [floorDimensions, floorArea]);

    const glConfig = useMemo(() => ({
        outputColorSpace: THREE.SRGBColorSpace,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        powerPreference: "high-performance",
        stencil: false,
        antialias: true,
        alpha: false,
    }), []);
    const [maxDistance, setMaxDistance] = useState(6.5);

    // Show checking state while validating model URL
    if (modelStatus === 'checking') {
        return (
            <div style={{ width: "100%", height: "100%", flex: 1, minHeight: "400px", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '40px', height: '40px', border: '3px solid #e2e8f0', borderTopColor: '#dc2626', borderRadius: '50%', animation: 'spin 0.7s linear infinite', margin: '0 auto 12px' }} />
                    <p style={{ color: '#64748b', fontSize: '14px', fontWeight: '500' }}>Preparing model…</p>
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
            </div>
        );
    }

    // Show error state when model URL is invalid
    if (modelStatus === 'error') {
        return (
            <div style={{ width: "100%", height: "100%", flex: 1, minHeight: "400px", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", borderRadius: "12px" }}>
                <div style={{ textAlign: 'center', padding: '32px', maxWidth: '400px', background: '#fff', borderRadius: '16px', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>⚠️</div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: '700', marginBottom: '8px', color: '#0f172a' }}>
                        Model could not be loaded
                    </h3>
                    <p style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '4px', wordBreak: 'break-all' }}>
                        {path}
                    </p>
                    {errorMsg && (
                        <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '8px', fontFamily: 'monospace' }}>
                            {errorMsg}
                        </p>
                    )}
                    <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '20px' }}>
                        Try another model from the sidebar, or check that the file exists in public/3Dmodels.
                    </p>
                    <button
                        type="button"
                        onClick={() => setRetryCount(c => c + 1)}
                        style={{
                            padding: '10px 20px',
                            background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            fontSize: '0.9rem',
                        }}
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{ width: "100%", height: "100%", flex: 1, minHeight: "400px", position: "relative", display: "flex", flexDirection: "column" }}>
            <ModelErrorBoundary key={path} modelPath={path}>
                <Canvas
                    gl={glConfig}
                    shadows
                    dpr={[1, 1.5]}
                    camera={{ position: cameraPosition, fov: 75 }}
                    style={{ flex: 1, minHeight: 0, width: "100%", height: "100%", display: "block" }}
                >
                    <ambientLight intensity={0.8} />
                    <directionalLight position={[10, 15, 8]} intensity={0.8} castShadow />
                    <directionalLight position={[-8, 10, -6]} intensity={0.4} color="#e0e7ff" />
                    <Suspense fallback={<Html center><div style={{ padding: '12px 20px', background: 'rgba(255,255,255,0.95)', borderRadius: '8px', fontSize: '14px', color: '#64748b' }}>Loading model…</div></Html>}>
                        <CombinedScene modelPath={path} />
                        <Environment preset="apartment" environmentIntensity={2.5} />
                        <ModelLoadedNotifier onReady={onModelReady} />
                    </Suspense>
                    <SceneBoundsTracker onBoundsCalculated={(bounds) => {
                        const size = new THREE.Vector3();
                        bounds.getSize(size);
                        const maxDim = Math.max(size.x, size.y, size.z);
                        setMaxDistance(maxDim * 0.7); // Dynamic limit
                    }} />
                    <OrbitControls
                        target={[0, 0, 0]}
                        enablePan={false}
                        enableZoom={true}
                        minDistance={0.5}
                        maxDistance={maxDistance}
                        minPolarAngle={0}
                        maxPolarAngle={Math.PI / 1.8}
                        makeDefault
                    />
                    <MeshSelector onSelect={handleSelect} onFloorMeshFound={handleFloorMeshFound} />
                </Canvas>
            </ModelErrorBoundary>

            {floorArea && (
                <div style={{ position: "absolute", bottom: 20, left: 20, background: "rgba(255,255,255,0.95)", color: "#0f172a", padding: "1rem", borderRadius: "0.5rem", maxWidth: "300px", border: "1px solid #e2e8f0", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
                    <div>Dimensions: {floorDimensions.width.toFixed(2)} × {floorDimensions.length.toFixed(2)} ft</div>
                    {debugInfo && (
                        <div style={{ marginTop: 8, fontSize: "0.9em" }}>
                            <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: "8px", marginTop: "8px", fontWeight: "bold" }}>Tile Information:</div>
                            <div>Size: {debugInfo.tileWidth}×{debugInfo.tileHeight} ft</div>
                            <div>Grid: {Math.ceil(debugInfo.repeatX)} × {Math.ceil(debugInfo.repeatY)}</div>
                            <div>Pieces: {debugInfo.tilesNeeded}</div>
                            <div style={{ fontSize: "0.8em", opacity: 0.6, marginTop: "4px" }}>(Unit: {debugInfo.unitType})</div>
                        </div>
                    )}
                </div>
            )}

            <DesignModal
                open={modal.open}
                meshType={modal.meshType}
                onClose={() => setModal({ ...modal, open: false })}
                onApply={handleApplyDesign}
                floorArea={floorArea}
                persistedDesigns={persistedSettings[modal.meshType]?.designs || []}
                persistedSettings={persistedSettings[modal.meshType]?.settings}
            />
        </div>
    );
};

export default VisualizerEngine;
