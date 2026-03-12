import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { updateHeroCamera } from './camera';

export function createHeroScene(renderer, scene) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x0b1020, 0);

  scene.background = null;
  scene.fog = new THREE.Fog(0x0b1020, 18, 45);

  const ambient = new THREE.AmbientLight(0xffffff, 0.58);
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(5, 8, 5);
  scene.add(ambient, dir);

  const fill = new THREE.DirectionalLight(0xbfd9ff, 0.6);
  fill.position.set(-5, 3, -3);
  scene.add(fill);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.06);
  scene.environment = env.texture;

  return { ambient, dir, fill, env, pmrem };
}

export function renderHeroFrame({
  renderer,
  scene,
  camera,
  particles,
  dt,
  elapsed,
  mouse,
  scrollProgress,
}) {
  particles.updateFormationByScroll(scrollProgress);
  particles.update(dt, elapsed, mouse);
  updateHeroCamera(camera, elapsed, mouse);
  renderer.render(scene, camera);
}

