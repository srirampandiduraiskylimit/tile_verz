import * as THREE from 'three';

export function createHeroCamera(width, height) {
  const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 120);
  camera.position.set(0, 1.3, 11.5);
  return camera;
}

export function updateHeroCamera(camera, time, mouse) {
  const orbit = 0.65;
  const tx = Math.sin(time * 0.12) * orbit + mouse.x * 0.85;
  const ty = 1.15 + Math.sin(time * 0.17) * 0.28 + mouse.y * 0.42;
  const tz = 10.8 + Math.cos(time * 0.11) * 0.6;

  camera.position.x += (tx - camera.position.x) * 0.04;
  camera.position.y += (ty - camera.position.y) * 0.04;
  camera.position.z += (tz - camera.position.z) * 0.04;
  camera.lookAt(0, 0.15, -1.25);
}

