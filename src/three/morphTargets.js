const rand = (min, max) => min + Math.random() * (max - min);

function createTargetArray(count) {
  return new Float32Array(count * 3);
}

export function createFloatingTargets(count) {
  const out = createTargetArray(count);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(Math.random()) * rand(5, 14);
    const a = Math.random() * Math.PI * 2;
    const y = rand(-2.5, 3.5);
    out[i * 3 + 0] = Math.cos(a) * r;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(a) * r;
  }
  return out;
}

export function createFloorGridTargets(count) {
  const out = createTargetArray(count);
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const spacing = 0.26;
  const offsetX = ((cols - 1) * spacing) * 0.5;
  const offsetZ = ((rows - 1) * spacing) * 0.5;
  for (let i = 0; i < count; i++) {
    const x = i % cols;
    const z = Math.floor(i / cols);
    out[i * 3 + 0] = x * spacing - offsetX;
    out[i * 3 + 1] = -1.35;
    out[i * 3 + 2] = z * spacing - offsetZ;
  }
  return out;
}

export function createWallTargets(count) {
  const out = createTargetArray(count);
  const cols = 40;
  const rows = Math.ceil(count / cols);
  const tileSize = 0.35;
  const grout = 0.02;
  const spacing = tileSize + grout;
  const wallWidth = cols * spacing;
  const wallHeight = rows * spacing;
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    out[i * 3 + 0] = col * spacing - wallWidth * 0.5 + spacing * 0.5;
    out[i * 3 + 1] = wallHeight * 0.5 - row * spacing - spacing * 0.5;
    out[i * 3 + 2] = -2.0;
  }
  return out;
}

export function createMosaicTargets(count) {
  const out = createTargetArray(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.pow(Math.random(), 0.85) * 8.5;
    const wave = Math.sin(a * 5.0) * 0.55;
    out[i * 3 + 0] = Math.cos(a) * (r + wave);
    out[i * 3 + 1] = Math.sin(a * 2.7) * 1.4 + rand(-0.8, 0.8);
    out[i * 3 + 2] = Math.sin(a) * (r + wave * 0.6) * 0.78;
  }
  return out;
}

export function createStairTargets(count) {
  const out = createTargetArray(count);
  const steps = 24;
  const perStep = Math.ceil(count / steps);
  const width = 12;
  for (let i = 0; i < count; i++) {
    const step = Math.floor(i / perStep);
    const idx = i % perStep;
    const t = idx / Math.max(1, perStep - 1);
    out[i * 3 + 0] = (t - 0.5) * width;
    out[i * 3 + 1] = -1.7 + step * 0.14;
    out[i * 3 + 2] = 4.5 - step * 0.38;
  }
  return out;
}

export function createExplosionTargets(count) {
  const out = createTargetArray(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(2 * Math.random() - 1);
    const r = rand(5, 18);
    out[i * 3 + 0] = Math.sin(b) * Math.cos(a) * r;
    out[i * 3 + 1] = Math.cos(b) * r * 0.6;
    out[i * 3 + 2] = Math.sin(b) * Math.sin(a) * r;
  }
  return out;
}

export function buildMorphTargets(count) {
  return {
    floating: createFloatingTargets(count),
    floor: createFloorGridTargets(count),
    wall: createWallTargets(count),
    mosaic: createMosaicTargets(count),
    staircase: createStairTargets(count),
    explosion: createExplosionTargets(count),
  };
}

