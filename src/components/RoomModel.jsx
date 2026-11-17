import React, { useEffect, useState, useMemo } from "react";
import { useGLTF, Html } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader";
import * as THREE from "three";
import { assetUrl } from "../config/assets";
import { disposeObject } from "../utils/assetLoader";

function findFloorMesh(scene) {
  let floorMesh = scene.getObjectByName("floor") || null;
  if (!floorMesh) {
    scene.traverse((child) => {
      if (!floorMesh && child.isMesh && child.geometry) {
        const name = (child.name || "").toLowerCase();
        if (
          name.includes("floor") ||
          name.includes("ground") ||
          name.includes("tile") ||
          name.includes("plane")
        ) {
          floorMesh = child;
        }
      }
    });
  }
  if (!floorMesh && scene.children.length) {
    scene.traverse((child) => {
      if (!floorMesh && child.isMesh && child.geometry) {
        const box =
          child.geometry.boundingBox ||
          (child.geometry.computeBoundingBox(), child.geometry.boundingBox);
        const sy = box.max.y - box.min.y;
        const sx = box.max.x - box.min.x;
        const sz = box.max.z - box.min.z;
        if (sy < 0.3 && (sx > 0.5 || sz > 0.5)) floorMesh = child;
      }
    });
  }
  return floorMesh;
}

function enhanceMeshGlossiness(child) {
  if (child.isMesh) {
    child.castShadow = true;
    child.receiveShadow = true;
    const name = (child.name || "").toLowerCase();
    if (name.includes("floor") || name.includes("ground") || name.includes("tile") || name.includes("wall") || name.includes("plane") || name.includes("cube")) {
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(mat => {
          if (mat) {
            mat.roughness = 0.06;
            mat.metalness = 0.05;
            mat.envMapIntensity = 2.5;
            if ('clearcoat' in mat) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.06;
            }
          }
        });
      }
    }
  }
}

export function GLBModel({ glbPath, onFloorAreaCalculated }) {
  const resolvedPath = useMemo(() => assetUrl(glbPath || "/3Dmodels/room.glb"), [glbPath]);
  const { scene } = useGLTF(resolvedPath, true, false);

  useEffect(() => {
    const floorMesh = findFloorMesh(scene);
    if (floorMesh && floorMesh.geometry) {
      const area = calculateMeshArea(floorMesh);
      const dimensions = calculateFloorDimensions(floorMesh);
      if (onFloorAreaCalculated) onFloorAreaCalculated(area, dimensions);
    }
  }, [scene, onFloorAreaCalculated]);

  // Do NOT dispose useGLTF scene — it's cached; dispose would corrupt cache

  scene.traverse((child) => {
    enhanceMeshGlossiness(child);
  });

  return <primitive object={scene} />;
}

export function FBXModel({ fbxPath, onFloorAreaCalculated }) {
  const [scene, setScene] = useState(null);
  const [error, setError] = useState(null);
  const resolvedPath = useMemo(() => assetUrl(fbxPath), [fbxPath]);

  useEffect(() => {
    setScene(null);
    setError(null);
    const loader = new FBXLoader();
    loader.load(
      resolvedPath,
      (object) => setScene(object),
      undefined,
      (err) => setError(err)
    );
  }, [resolvedPath]);

  useEffect(() => {
    if (!scene || !onFloorAreaCalculated) return;
    const floorMesh = findFloorMesh(scene);
    if (floorMesh && floorMesh.geometry) {
      const area = calculateMeshArea(floorMesh);
      const dimensions = calculateFloorDimensions(floorMesh);
      onFloorAreaCalculated(area, dimensions);
    }
  }, [scene, onFloorAreaCalculated]);

  useEffect(() => {
    return () => {
      if (scene) disposeObject(scene);
    };
  }, [scene]);

  if (error) {
    console.error("FBX load error:", error);
    return null;
  }
  if (!scene) return null;

  scene.traverse((child) => {
    enhanceMeshGlossiness(child);
  });

  return <primitive object={scene} />;
}

export function DAEModel({ daePath, onFloorAreaCalculated }) {
  const [scene, setScene] = useState(null);
  const [error, setError] = useState(null);
  const resolvedPath = useMemo(() => assetUrl(daePath), [daePath]);

  useEffect(() => {
    setScene(null);
    setError(null);
    const loader = new ColladaLoader();
    const tryLoad = (url, isFallback = false) => {
      const basePath = url.replace(/[^/]+$/, "") || "/";
      loader.setPath(basePath);
      loader.load(
        url,
        (result) => {
          if (result && result.scene) setScene(result.scene);
          else setError(new Error("Invalid DAE result"));
        },
        undefined,
        (err) => {
          if (!isFallback && url === resolvedPath && resolvedPath.includes("/skp/")) {
            tryLoad(resolvedPath.replace("/skp/", "/3Dmodels/"), true);
          } else {
            setError(err || new Error("Failed to load DAE"));
          }
        }
      );
    };
    tryLoad(resolvedPath);
  }, [resolvedPath]);

  useEffect(() => {
    if (!scene || !onFloorAreaCalculated) return;
    const floorMesh = findFloorMesh(scene);
    if (floorMesh && floorMesh.geometry) {
      const area = calculateMeshArea(floorMesh);
      const dimensions = calculateFloorDimensions(floorMesh);
      onFloorAreaCalculated(area, dimensions);
    }
  }, [scene, onFloorAreaCalculated]);

  useEffect(() => {
    return () => {
      if (scene) disposeObject(scene);
    };
  }, [scene]);

  if (error) {
    console.error("DAE/Collada load error:", error);
    return (
      <Html center>
        <div
          style={{
            padding: "16px 24px",
            background: "#ffffff",
            color: "#0f172a",
            borderRadius: "12px",
            maxWidth: "340px",
            fontSize: "14px",
            lineHeight: 1.5,
            border: "1px solid #e2e8f0",
            boxShadow: "0 10px 40px rgba(0,0,0,0.12)",
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 8, color: "#dc2626 " }}>
            Model not loaded
          </div>
          <div>
            This viewer loads <strong>Collada (.dae)</strong> files only. .skp files
            cannot be loaded in the browser.
          </div>
          <div style={{ marginTop: 8 }}>
            If you have a SketchUp .skp file: in SketchUp go to{" "}
            <strong>File → Export → 3D Model → COLLADA (.dae)</strong>, then save{" "}
            <code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
              living.dae
            </code>{" "}
            in{" "}
            <code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
              public/3Dmodels/
            </code>{" "}
            or{" "}
            <code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
              public/skp/
            </code>
            .
          </div>
        </div>
      </Html>
    );
  }
  if (!scene) return null;

  scene.traverse((child) => {
    enhanceMeshGlossiness(child);
  });

  return <primitive object={scene} />;
}

export function calculateMeshArea(mesh) {
  const geometry = mesh.geometry;
  let area = 0;

  if (geometry.isBufferGeometry) {
    const position = geometry.attributes.position;
    const index = geometry.index;

    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        const a = new THREE.Vector3().fromBufferAttribute(position, index.getX(i));
        const b = new THREE.Vector3().fromBufferAttribute(position, index.getX(i + 1));
        const c = new THREE.Vector3().fromBufferAttribute(position, index.getX(i + 2));
        const ab = new THREE.Vector2(b.x - a.x, b.z - a.z);
        const ac = new THREE.Vector2(c.x - a.x, c.z - a.z);
        area += Math.abs(ab.cross(ac)) / 2;
      }
    } else {
      for (let i = 0; i < position.count; i += 3) {
        const a = new THREE.Vector3().fromBufferAttribute(position, i);
        const b = new THREE.Vector3().fromBufferAttribute(position, i + 1);
        const c = new THREE.Vector3().fromBufferAttribute(position, i + 2);
        const ab = new THREE.Vector2(b.x - a.x, b.z - a.z);
        const ac = new THREE.Vector2(c.x - a.x, c.z - a.z);
        area += Math.abs(ab.cross(ac)) / 2;
      }
    }
  }

  return area;
}

export function calculateFloorDimensions(mesh) {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  return {
    width: box.max.x - box.min.x,
    length: box.max.z - box.min.z,
  };
}

function CombinedScene({ modelPath = "/3Dmodels/room.glb" }) {
  const path = (modelPath || "").toLowerCase();
  const isFbx = path.endsWith(".fbx");
  const isDae = path.endsWith(".dae");
  const isSkp = path.endsWith(".skp");
  const daePath = isSkp ? modelPath.replace(/\.skp$/i, ".dae") : modelPath;

  return (
    <>
      {isFbx && (
        <FBXModel fbxPath={modelPath} onFloorAreaCalculated={() => { }} />
      )}
      {(isDae || isSkp) && (
        <DAEModel daePath={isSkp ? daePath : modelPath} onFloorAreaCalculated={() => { }} />
      )}
      {!isFbx && !isDae && !isSkp && (
        <GLBModel glbPath={modelPath} onFloorAreaCalculated={() => { }} />
      )}
    </>
  );
}

export default React.memo(CombinedScene, (prev, next) => prev.modelPath === next.modelPath);
