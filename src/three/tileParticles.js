import * as THREE from 'three';
import { buildMorphTargets } from './morphTargets';

const FORMATION_BY_SCROLL = [
  { max: 0.15, id: 'floating', label: 'Floating Tiles' },
  { max: 0.35, id: 'floor', label: 'Floor Tile Layout' },
  { max: 0.55, id: 'wall', label: 'Wall Tiles' },
  { max: 0.75, id: 'mosaic', label: 'Mosaic Pattern' },
  { max: 0.93, id: 'staircase', label: 'Staircase Tiles' },
  { max: 1.01, id: 'explosion', label: 'Tile Explosion' },
];

function pickFormation(progress) {
  for (const step of FORMATION_BY_SCROLL) {
    if (progress <= step.max) return step;
  }
  return FORMATION_BY_SCROLL[0];
}

function createProceduralTileTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Marble-like base
  const baseGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  baseGrad.addColorStop(0, '#efebe4');
  baseGrad.addColorStop(0.5, '#e2dbd2');
  baseGrad.addColorStop(1, '#f4f1ea');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine marble noise grain
  const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.85));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.65));
  }
  ctx.putImageData(id, 0, 0);

  // Primary veins
  ctx.globalAlpha = 0.24;
  ctx.strokeStyle = '#bcb1a4';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++) {
    const y = 16 + i * 28;
    ctx.beginPath();
    ctx.moveTo(-14, y + Math.sin(i * 0.9) * 8);
    ctx.bezierCurveTo(54, y - 18, 178, y + 22, 274, y - 9);
    ctx.stroke();
  }

  // Secondary thin veins
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#9f9387';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 11; i++) {
    const y = 8 + i * 23;
    ctx.beginPath();
    ctx.moveTo(-10, y + Math.cos(i * 1.2) * 6);
    ctx.bezierCurveTo(70, y - 8, 155, y + 13, 266, y - 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export class TileParticles {
  constructor(scene, { count = 1000 } = {}) {
    this.scene = scene;
    this.count = count;
    this.targets = buildMorphTargets(count);
    this.currentFormation = 'floating';
    this.currentFormationLabel = 'Floating Tiles';

    this.positions = new Float32Array(count * 3);
    this.rotations = new Float32Array(count * 3);
    this.scales = new Float32Array(count);
    this.spinSpeed = new Float32Array(count);
    this.baseY = new Float32Array(count);

    this.tempObject = new THREE.Object3D();
    this.tempEuler = new THREE.Euler();
    this.tempColor = new THREE.Color();
    this.tileTexture = createProceduralTileTexture();

    const geometry = new THREE.BoxGeometry(0.35, 0.02, 0.35);
    geometry.setAttribute('instanceColor', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));

    const material = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: this.tileTexture,
      roughness: 0.0,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.0,
      reflectivity: 1.0,
      ior: 1.5,
      vertexColors: true,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this._initInstances();
    scene.add(this.mesh);
  }

  _initInstances() {
    const initial = this.targets.floating;
    const colorAttr = this.mesh.geometry.getAttribute('instanceColor');
    for (let i = 0; i < this.count; i++) {
      this.positions[i * 3 + 0] = initial[i * 3 + 0];
      this.positions[i * 3 + 1] = initial[i * 3 + 1];
      this.positions[i * 3 + 2] = initial[i * 3 + 2];

      this.rotations[i * 3 + 0] = Math.random() * Math.PI;
      this.rotations[i * 3 + 1] = Math.random() * Math.PI;
      this.rotations[i * 3 + 2] = Math.random() * Math.PI;
      this.scales[i] = 0.96 + Math.random() * 0.16;
      this.spinSpeed[i] = 0.28 + Math.random() * 0.8;
      this.baseY[i] = this.positions[i * 3 + 1];

      const tone = 0.78 + Math.random() * 0.2;
      this.tempColor.setRGB(tone, tone * 0.985, tone * 0.95);
      colorAttr.setXYZ(i, this.tempColor.r, this.tempColor.g, this.tempColor.b);

      this.tempObject.position.set(
        this.positions[i * 3 + 0],
        this.positions[i * 3 + 1],
        this.positions[i * 3 + 2],
      );
      this.tempObject.rotation.set(
        this.rotations[i * 3 + 0],
        this.rotations[i * 3 + 1],
        this.rotations[i * 3 + 2],
      );
      this.tempObject.scale.setScalar(this.scales[i]);
      this.tempObject.updateMatrix();
      this.mesh.setMatrixAt(i, this.tempObject.matrix);
    }
    colorAttr.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  updateFormationByScroll(progress) {
    const step = pickFormation(progress);
    this.currentFormation = step.id;
    this.currentFormationLabel = step.label;
  }

  update(dt, elapsed, mouseNdc) {
    const target = this.targets[this.currentFormation] || this.targets.floating;
    const isWall = this.currentFormation === 'wall';
    const k = this.currentFormation === 'explosion' ? 2.9 : isWall ? 2.4 : 2.1;
    const mousePullX = mouseNdc.x * 0.9;
    const mousePullY = mouseNdc.y * 0.55;
    const wallCols = 40;
    const wallRows = Math.ceil(this.count / wallCols);

    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      const tx = target[idx + 0];
      const ty = target[idx + 1];
      const tz = target[idx + 2];

      const pulse = Math.sin(elapsed * (0.6 + this.spinSpeed[i] * 0.12) + i * 0.013) * 0.03;
      const targetX = tx + (isWall ? mousePullX * 0.04 : mousePullX * 0.45) + (isWall ? 0 : pulse);
      const targetY = ty + (isWall ? mousePullY * 0.04 : mousePullY * 0.28) + (isWall ? 0 : pulse * 0.4);
      let targetZ = tz - (isWall ? 0 : mousePullX * 0.18);

      if (isWall) {
        const row = Math.floor(i / wallCols);
        const col = i % wallCols;
        // Sequential install wave: top rows lock first, then move downward.
        const rowFromTop = (wallRows - 1) - row;
        const rowDelay = rowFromTop * 0.11;
        const subtleStagger = (col % 8) * 0.014;
        const localTime = Math.max(0, elapsed - rowDelay - subtleStagger);
        const rawProgress = Math.min(1, localTime * 1.45);
        const progress = rawProgress * rawProgress * (3 - 2 * rawProgress); // smoothstep easing
        const frontOffset = (1 - progress) * 1.55;
        targetZ = tz + frontOffset;
      }

      let lerpGain = Math.min(0.22, dt * k);
      const distToWall =
        Math.abs(this.positions[idx + 0] - tx)
        + Math.abs(this.positions[idx + 1] - ty)
        + Math.abs(this.positions[idx + 2] - tz);
      if (isWall && distToWall < 0.22) {
        // Snap as tiles get close to installed wall positions.
        lerpGain = Math.min(0.38, dt * (k * 1.9));
        targetZ = tz;
      }

      this.positions[idx + 0] += (targetX - this.positions[idx + 0]) * lerpGain;
      this.positions[idx + 1] += (targetY - this.positions[idx + 1]) * lerpGain;
      this.positions[idx + 2] += (targetZ - this.positions[idx + 2]) * lerpGain;

      if (isWall) {
        // Lock tiles flat during wall installation.
        this.rotations[idx + 0] = 0;
        this.rotations[idx + 1] = 0;
        this.rotations[idx + 2] = 0;
      } else {
        this.rotations[idx + 0] += dt * this.spinSpeed[i] * 0.72;
        this.rotations[idx + 1] += dt * this.spinSpeed[i] * 0.45;
        this.rotations[idx + 2] += dt * this.spinSpeed[i] * 0.31;
      }

      this.tempObject.position.set(this.positions[idx + 0], this.positions[idx + 1], this.positions[idx + 2]);
      this.tempEuler.set(this.rotations[idx + 0], this.rotations[idx + 1], this.rotations[idx + 2]);
      this.tempObject.quaternion.setFromEuler(this.tempEuler);
      this.tempObject.scale.setScalar(this.scales[i]);
      this.tempObject.updateMatrix();
      this.mesh.setMatrixAt(i, this.tempObject.matrix);
    }

    if (this.mesh.material?.uniforms?.uTime) {
      this.mesh.material.uniforms.uTime.value = elapsed;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.tileTexture) this.tileTexture.dispose();
  }
}

