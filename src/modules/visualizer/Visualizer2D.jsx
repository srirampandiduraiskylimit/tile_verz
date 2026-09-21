import React, { useRef, useState, useEffect, useCallback, Suspense } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, Html } from "@react-three/drei";
import CombinedScene from "../../components/RoomModel";
import * as THREE from "three";
import DesignModal from "../../components/DesignModal";
import ModelErrorBoundary from "../../components/ModelErrorBoundary";
import { getTextureLoader, resolveDesignUrl } from "../../utils/assetLoader";

// Reusing MESH_TYPE_MAP and core logic from VisualizerEngine/VisualizerView
// We will need to pass the same props.

const MESH_TYPE_MAP = {
    Cube017: "floor",
    Cube022: "wall",
    Cube001: "sofa",
    Cube012: "curtain",
    "G-__556050": "curtain",
};

const getMeshType = (mesh) => {
    if (!mesh) return "wall";
    const meshName = mesh.name;
    if (MESH_TYPE_MAP[meshName]) return MESH_TYPE_MAP[meshName];
    const name = (meshName || "").toLowerCase();
    if (name.includes("floor") || name.includes("ground") || name.includes("tile") || name.includes("carpet") || name === "plane" || name.includes("base_") || name.includes("stair") || name.includes("step") || name.includes("tread") || name.includes("riser")) return "floor";
    if (name.includes("wall") || name.includes("surface") || name.startsWith("wall_") || name.includes("panel") || name.includes("bathroom") || name.includes("industrial")) return "wall";
    if (name.includes("sofa") || name.includes("furniture")) return "sofa";
    if (name.includes("curtain")) return "curtain";
    if (mesh.geometry) {
        mesh.updateWorldMatrix(true, false);
        const box = new THREE.Box3().setFromObject(mesh);
        const size = new THREE.Vector3();
        box.getSize(size);
        const minDim = Math.min(size.x, size.y, size.z);
        const maxDim = Math.max(size.x, size.y, size.z);
        const center = new THREE.Vector3();
        box.getCenter(center);
        if (size.y <= minDim * 1.5 && size.y < maxDim * 0.5) {
            if (center.y > 2.0) return "ceiling";
            return "floor";
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const localBox = mesh.geometry.boundingBox;
        const ly = localBox.max.y - localBox.min.y;
        const lx = localBox.max.x - localBox.min.x;
        const lz = localBox.max.z - localBox.min.z;
        if (ly < 0.5 && (lx > 0.3 || lz > 0.3)) {
            if (center.y > 2.0) return "ceiling";
            return "floor";
        }
        if (size.y > size.x * 1.2 && size.y > size.z * 1.2) return "wall";
        if (size.x < 0.4 || size.z < 0.4) return "wall";
        if (lx < 0.3 || lz < 0.3) return "wall";
    }
    return "wall";
};

// Component to handle interactions (click surface to apply tiles)
function InteractionHandler({ onSelect }) {
    const { gl, camera, scene } = useThree();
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

const textureLoader = getTextureLoader();

// Fit perspective camera so the entire model is visible with a fixed front view (+Z).
// Updates OrbitControls target atomically via makeDefault store entry to prevent recursive jitter.
function FitInteriorCamera({ modelPath }) {
    const { scene, camera } = useThree();
    const fittedRef = useRef(false);
    // Access OrbitControls via the makeDefault store entry
    const controls = useThree(state => state.controls);
    const controlsRef = useRef(null);

    useEffect(() => { controlsRef.current = controls; }, [controls]);
    useEffect(() => { fittedRef.current = false; }, [modelPath]);

    useEffect(() => {
        if (!camera.isPerspectiveCamera) return;
        const run = () => {
            if (fittedRef.current) return;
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
            if (box.isEmpty()) return;
            const center = new THREE.Vector3();
            box.getCenter(center);
            const size = new THREE.Vector3();
            box.getSize(size);

            const fovRad = (camera.fov * Math.PI) / 180;
            const aspect = camera.aspect || 1.33;
            const fitHeightDist = (size.y / 2) / Math.tan(fovRad / 2);
            const hFov = Math.atan(Math.tan(fovRad / 2) * aspect);
            const fitWidthDist = (size.x / 2) / Math.tan(hFov);
            const fitDistance = Math.max(fitHeightDist, fitWidthDist) * 1.15 + 0.3;

            // Fixed front view: camera from +Z, centred on model
            camera.position.set(center.x, center.y, center.z + fitDistance);
            camera.lookAt(center.x, center.y, center.z);
            camera.updateProjectionMatrix();

            // Atomically update OrbitControls target so it doesn't override the camera
            const ctrl = controlsRef.current;
            if (ctrl) {
                ctrl.target.set(center.x, center.y, center.z);
                ctrl.update();
            }
            fittedRef.current = true;
        };
        const t = setTimeout(run, 500);
        return () => clearTimeout(t);
    }, [scene, camera, modelPath]);

    return null;
}

const Visualizer2D = ({
    modelPath,
    persistedSettings,
    onUpdateSettings,
    activeMeshType,
    // Unused but passed props
    floorArea, setFloorArea, floorDimensions, setFloorDimensions
}) => {

    // We reuse logic from VisualizerEngine but tailored for 2D View
    const [modal, setModal] = useState({ open: false, mesh: null, meshType: null });
    const lastSelectedMesh = useRef(null);

    const handleSelect = useCallback((mesh) => {
        const meshType = getMeshType(mesh) || "floor";
        setModal({ open: true, mesh, meshType });
        lastSelectedMesh.current = mesh;
    }, []);

    const handleApplyDesign = useCallback((designs, settings) => {
        if (!lastSelectedMesh.current) return;
        const meshType = getMeshType(lastSelectedMesh.current) || "floor";
        const designList = Array.isArray(designs) ? designs : [designs];

        onUpdateSettings(meshType, designList, settings);
        applyDesignToMesh(lastSelectedMesh.current, meshType, designList, settings, floorDimensions);
    }, [floorDimensions, onUpdateSettings]);

    const applyDesignToMesh = (mesh, meshType, designList, settings, floorDimensions) => {
        if (settings.solidColor) {
            const materialProps = { color: settings.solidColor };
            if (meshType === "wall" || meshType === "floor") Object.assign(materialProps, { metalness: 0.05, roughness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.06, reflectivity: 1.0, envMapIntensity: 2.5, ior: 1.52 });
            else if (meshType === "sofa") Object.assign(materialProps, { metalness: 0.1, roughness: 0.8 });
            else if (meshType === "curtain") Object.assign(materialProps, { metalness: 0, roughness: 1, transparent: true, side: THREE.DoubleSide, opacity: 0.95 });
            mesh.material = new THREE.MeshPhysicalMaterial({ ...materialProps });
            return;
        }

        if (designList.length === 0) return;

        const loadTextures = designList.map(design =>
            new Promise((resolve, reject) => {
                const url = resolveDesignUrl(design.image);
                textureLoader.load(url || design.image, (tex) => {
                    if (tex.image && tex.image.complete) resolve(tex);
                    else { tex.image.onload = () => resolve(tex); tex.image.onerror = reject; }
                }, undefined, reject);
            })
        );

        Promise.all(loadTextures).then((textures) => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            const baseWidth = textures[0].image.width;
            const baseHeight = textures[0].image.height;
            const grout = settings.groutSize;

            let patternUnitWidth = baseWidth, patternUnitHeight = baseHeight;
            if (settings.layout === "brick") { patternUnitWidth = baseWidth; patternUnitHeight = baseHeight * 2; }
            else if (settings.layout === "herringbone") { patternUnitWidth = baseHeight * 2; patternUnitHeight = baseHeight * 2; }
            else if (settings.layout === "basketweave") { patternUnitWidth = baseWidth * 2; patternUnitHeight = baseHeight * 2; }
            else if (settings.layout === "random") { patternUnitWidth = baseWidth * 4; patternUnitHeight = baseHeight * 4; }
            else if (settings.layout === "row") { patternUnitWidth = baseWidth; patternUnitHeight = baseHeight * textures.length; }
            else if (settings.layout === "column") { patternUnitWidth = baseWidth * textures.length; patternUnitHeight = baseHeight; }
            else if (settings.layout === "grid") { patternUnitWidth = baseWidth * textures.length; patternUnitHeight = baseHeight * textures.length; }
            else { patternUnitWidth = baseWidth * textures.length; patternUnitHeight = baseHeight; }

            canvas.width = patternUnitWidth;
            canvas.height = patternUnitHeight;
            ctx.fillStyle = settings.groutColor || "#808080";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const drawTile = (tex, x, y, w, h, rotation = 0) => {
                ctx.save();
                ctx.translate(x + w / 2, y + h / 2);
                ctx.rotate(rotation);
                ctx.drawImage(tex.image, -w / 2 + grout / 2, -h / 2 + grout / 2, w - grout, h - grout);
                ctx.restore();
            };

            if (settings.layout === "brick") {
                drawTile(textures[0], 0, 0, baseWidth, baseHeight);
                const tex2 = textures[1] || textures[0];
                drawTile(tex2, -baseWidth / 2, baseHeight, baseWidth, baseHeight);
                drawTile(tex2, baseWidth / 2, baseHeight, baseWidth, baseHeight);
            } else if (settings.layout === "herringbone") {
                ctx.save();
                ctx.translate(canvas.width / 2, canvas.height / 2);
                ctx.rotate(Math.PI / 4);
                const size = baseHeight;
                drawTile(textures[0], -size, -size / 2, size, size * 2);
                drawTile(textures[1] || textures[0], 0, -size, size * 2, size);
                ctx.restore();
            } else if (settings.layout === "basketweave") {
                const tex = textures;
                drawTile(tex[0], 0, 0, baseWidth / 2, baseHeight);
                drawTile(tex[0], baseWidth / 2, 0, baseWidth / 2, baseHeight);
                drawTile(tex[1] || tex[0], baseWidth, 0, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], baseWidth, baseHeight / 2, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], 0, baseHeight, baseWidth, baseHeight / 2);
                drawTile(tex[1] || tex[0], 0, baseHeight * 1.5, baseWidth, baseHeight / 2);
                drawTile(tex[0], baseWidth, baseHeight, baseWidth / 2, baseHeight);
                drawTile(tex[0], baseWidth * 1.5, baseHeight, baseWidth / 2, baseHeight);
            } else if (settings.layout === "random") {
                for (let i = 0; i < 4; i++)
                    for (let j = 0; j < 4; j++)
                        drawTile(textures[Math.floor(Math.random() * textures.length)], i * baseWidth, j * baseHeight, baseWidth, baseHeight);
            } else if (settings.layout === "diagonal") {
                ctx.save();
                ctx.translate(canvas.width / 2, canvas.height / 2);
                ctx.rotate(Math.PI / 4);
                drawTile(textures[0], -baseWidth / 2, -baseHeight / 2, baseWidth, baseHeight);
                ctx.restore();
            } else if (settings.layout === "row") {
                const tileWeights = designList.map(d => settings.tileSpans?.[d.name]?.weight || 1);
                const totalWeight = tileWeights.reduce((a, b) => a + b, 0);
                let currentY = canvas.height;
                textures.forEach((tex, i) => {
                    const h = (tileWeights[i] / totalWeight) * canvas.height;
                    currentY -= h;
                    drawTile(tex, 0, currentY, canvas.width, h);
                });
            } else if (settings.layout === "column") {
                const tileWeights = designList.map(d => settings.tileSpans?.[d.name]?.weight || 1);
                const totalWeight = tileWeights.reduce((a, b) => a + b, 0);
                let currentX = 0;
                textures.forEach((tex, i) => {
                    const w = (tileWeights[i] / totalWeight) * canvas.width;
                    drawTile(tex, currentX, 0, w, canvas.height);
                    currentX += w;
                });
            } else if (settings.layout === "grid") {
                const n = textures.length;
                for (let r = 0; r < n; r++)
                    for (let c = 0; c < n; c++)
                        drawTile(textures[(r + c) % n], c * baseWidth, r * baseHeight, baseWidth, baseHeight);
            } else {
                textures.forEach((tex, index) => drawTile(tex, index * baseWidth, 0, baseWidth, baseHeight));
            }

            const borderedTexture = new THREE.CanvasTexture(canvas);
            borderedTexture.colorSpace = THREE.SRGBColorSpace;

            const primaryDesign = designList[0];
            const UNITS_CONVERSION = 3.28084;

            if (meshType === "floor" && primaryDesign.dimensions && floorDimensions && floorDimensions.width > 0) {
                borderedTexture.wrapS = borderedTexture.wrapT = THREE.RepeatWrapping;
                const patternWidthInFeet = (canvas.width / baseWidth) * primaryDesign.dimensions.width;
                const patternHeightInFeet = (canvas.height / baseHeight) * primaryDesign.dimensions.height;
                borderedTexture.repeat.set(floorDimensions.width / patternWidthInFeet, floorDimensions.length / patternHeightInFeet);
                borderedTexture.offset.set(0, 0);
            } else if (meshType === "wall" && settings.singlePatternMode && primaryDesign.dimensions) {
                borderedTexture.wrapS = borderedTexture.wrapT = THREE.ClampToEdgeWrapping;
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
                borderedTexture.wrapS = borderedTexture.wrapT = THREE.RepeatWrapping;
                const columns = Math.max(1, Math.round(settings.columnCount ?? 1));
                const rows = Math.max(1, Math.round(settings.rowCount ?? 1));
                borderedTexture.repeat.set(columns, rows);
                borderedTexture.offset.set(0, 0);
            }

            let materialProps = { map: borderedTexture, color: "#ffffff" };
            if (meshType === "wall" || meshType === "floor") Object.assign(materialProps, { metalness: 0.05, roughness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.06, reflectivity: 1.0, envMapIntensity: 2.5, ior: 1.52 });
            else if (meshType === "sofa") Object.assign(materialProps, { metalness: 0.1, roughness: 0.8 });
            else if (meshType === "curtain") Object.assign(materialProps, { metalness: 0, roughness: 1, transparent: true, side: THREE.DoubleSide, opacity: 0.95 });
            mesh.material = new THREE.MeshPhysicalMaterial(materialProps);
            mesh.material.needsUpdate = true;
        }).catch(err => console.error("Error loading textures for 2D pattern:", err));
    };

    const glConfig = useRef({
        outputColorSpace: THREE.SRGBColorSpace,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        powerPreference: "high-performance",
        stencil: false,
        antialias: true,
        alpha: false,
    }).current;

    return (
        <div style={{ width: '100%', flex: 1, minHeight: 0, background: '#f1f5f9', position: 'relative', display: 'flex', flexDirection: 'column' }}>
            <ModelErrorBoundary key={modelPath} modelPath={modelPath}>
                <Canvas gl={glConfig} shadows dpr={[1, 1.5]} camera={{ position: [0, 1.6, 5], fov: 75 }} style={{ flex: 1, minHeight: 0, display: 'block' }}>
                    <ambientLight intensity={0.8} />
                    <directionalLight position={[10, 15, 8]} intensity={0.8} castShadow />
                    <directionalLight position={[-8, 10, -6]} intensity={0.4} color="#e0e7ff" />
                    <Environment preset="apartment" environmentIntensity={2.5} />
                    <Suspense fallback={<Html center><div style={{ padding: '12px 20px', background: 'rgba(255,255,255,0.95)', borderRadius: '8px', fontSize: '14px', color: '#64748b' }}>Loading model…</div></Html>}>
                        <CombinedScene modelPath={modelPath} />
                    </Suspense>
                    <FitInteriorCamera modelPath={modelPath} />
                    <InteractionHandler onSelect={handleSelect} />
                    <OrbitControls
                        enableRotate={false}
                        enableZoom={true}
                        enablePan={true}
                        minDistance={0.5}
                        maxDistance={50}
                        makeDefault
                    />
                </Canvas>
            </ModelErrorBoundary>

            <div style={{
                position: 'absolute',
                top: 20,
                right: 20,
                background: 'rgba(255,255,255,0.95)',
                color: '#0f172a',
                padding: '10px 15px',
                borderRadius: '8px',
                fontSize: '14px',
                pointerEvents: 'none',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}>
                2D Wall view — Click a wall or floor to apply tiles.
            </div>

            <DesignModal
                open={modal.open}
                meshType={modal.meshType}
                onClose={() => setModal({ ...modal, open: false })}
                onApply={handleApplyDesign}
                floorArea={null} // Area calc might handle elsewhere
                persistedDesigns={persistedSettings[modal.meshType]?.designs || []}
                persistedSettings={persistedSettings[modal.meshType]?.settings}
            />
        </div>
    );
};

export default Visualizer2D;
