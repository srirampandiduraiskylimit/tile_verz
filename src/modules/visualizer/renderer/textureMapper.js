function quadToPixels(quad, width, height) {
  if (!Array.isArray(quad) || quad.length < 4) return null;
  return quad.slice(0, 4).map((p) => ({
    x: p.x <= 1 ? p.x * width : p.x,
    y: p.y <= 1 ? p.y * height : p.y,
  }));
}

function polygonBounds(points) {
  if (!points?.length) return { minX: 0, minY: 0, maxX: 1, maxY: 1, width: 1, height: 1 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

function lerpQuad(p0, p1, p2, p3, u, v) {
  return {
    x: (1 - u) * (1 - v) * p0.x + u * (1 - v) * p1.x + u * v * p2.x + (1 - u) * v * p3.x,
    y: (1 - u) * (1 - v) * p0.y + u * (1 - v) * p1.y + u * v * p2.y + (1 - u) * v * p3.y,
  };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function computeSurfaceRepeats({
  quad,
  roomWidth,
  roomHeight,
  patternWidth,
  patternHeight,
  tileSizeMm = { width: 600, height: 600 },
  rowCount,
  columnCount,
  layout = 'straight',
}) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  const bounds = polygonBounds(pxQuad);
  const sizeW = Math.max(1, Number(tileSizeMm?.width) || 600);
  const sizeH = Math.max(1, Number(tileSizeMm?.height) || 600);
  const sizeScaleX = 600 / sizeW;
  const sizeScaleY = 600 / sizeH;
  const baseX = bounds.width / Math.max(1, patternWidth);
  const baseY = bounds.height / Math.max(1, patternHeight);
  let x = clamp(baseX * sizeScaleX, 1, 80);
  let y = clamp(baseY * sizeScaleY, 1, 80);

  // For row/stack layouts we treat the pattern canvas as a single full-height band stack
  // (e.g. 50/50 for two tiles, or 8/1/1 with grout inside), so we do NOT repeat it vertically.
  // We stretch that one stack over the surface height.
  if (layout === 'row' || layout === 'stack') {
    y = 1;
  } else {
    // When rowCount/columnCount are set (>= 1), use them as the actual repeat count.
    // 0 or undefined = "auto" (fill from size).
    if (rowCount != null && rowCount >= 1) y = Math.max(1, Math.round(rowCount));
  }
  if (columnCount != null && columnCount >= 1) x = Math.max(1, Math.round(columnCount));
  return { x, y };
}

function mapUV(u, v, rowIdx, layout, rotationDeg) {
  let uu = u;
  let vv = v;
  if (layout === 'brick') {
    uu += rowIdx % 2 === 0 ? 0 : 0.5;
  }
  if (rotationDeg === 90) {
    const t = uu;
    uu = vv;
    vv = 1 - t;
  }
  return { u: uu, v: vv };
}

function drawTexturedTriangle(ctx, pattern, pw, ph, su0, sv0, su1, sv1, su2, sv2, dx0, dy0, dx1, dy1, dx2, dy2) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx1, dy1);
  ctx.lineTo(dx2, dy2);
  ctx.closePath();
  ctx.clip();

  const sx0 = su0 * pw, sy0 = sv0 * ph;
  const sx1 = su1 * pw, sy1 = sv1 * ph;
  const sx2 = su2 * pw, sy2 = sv2 * ph;
  const den = (sx0 - sx2) * (sy1 - sy2) - (sx1 - sx2) * (sy0 - sy2);
  if (Math.abs(den) < 1e-6) { ctx.restore(); return; }

  const a = ((dx0 - dx2) * (sy1 - sy2) - (dx1 - dx2) * (sy0 - sy2)) / den;
  const b = ((dx1 - dx2) * (sy0 - sy2) - (dx0 - dx2) * (sy1 - sy2)) / den;
  const c = dx2 - a * sx2 - b * sy2;
  const d = ((dy0 - dy2) * (sy1 - sy2) - (dy1 - dy2) * (sy0 - sy2)) / den;
  const e = ((dy1 - dy2) * (sy0 - sy2) - (dy0 - dy2) * (sy1 - sy2)) / den;
  const f = dy2 - d * sx2 - e * sy2;

  ctx.transform(a, d, b, e, c, f);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, pw * 100, ph * 100);
  ctx.restore();
}

export function drawPatternIntoQuad(ctx, {
  patternCanvas,
  quad,
  roomWidth,
  roomHeight,
  repeatsX,
  repeatsY,
  subdivisions = 16,
  layout = 'straight',
  rotationDeg = 0,
}) {
  const pxQuad = quadToPixels(quad, roomWidth, roomHeight);
  if (!pxQuad) return;
  const [p0, p1, p2, p3] = pxQuad;
  const pattern = ctx.createPattern(patternCanvas, 'repeat');
  if (!pattern) return;
  const pw = Math.max(1, patternCanvas.width);
  const ph = Math.max(1, patternCanvas.height);

  for (let r = 0; r < subdivisions; r++) {
    const v0 = r / subdivisions;
    const v1 = (r + 1) / subdivisions;
    for (let c = 0; c < subdivisions; c++) {
      const u0 = c / subdivisions;
      const u1 = (c + 1) / subdivisions;
      const q0 = lerpQuad(p0, p1, p2, p3, u0, v0);
      const q1 = lerpQuad(p0, p1, p2, p3, u1, v0);
      const q2 = lerpQuad(p0, p1, p2, p3, u1, v1);
      const q3 = lerpQuad(p0, p1, p2, p3, u0, v1);

      const uv0 = mapUV(u0 * repeatsX, v0 * repeatsY, r, layout, rotationDeg);
      const uv1 = mapUV(u1 * repeatsX, v0 * repeatsY, r, layout, rotationDeg);
      const uv2 = mapUV(u1 * repeatsX, v1 * repeatsY, r + 1, layout, rotationDeg);
      const uv3 = mapUV(u0 * repeatsX, v1 * repeatsY, r + 1, layout, rotationDeg);

      drawTexturedTriangle(ctx, pattern, pw, ph, uv0.u, uv0.v, uv1.u, uv1.v, uv3.u, uv3.v, q0.x, q0.y, q1.x, q1.y, q3.x, q3.y);
      drawTexturedTriangle(ctx, pattern, pw, ph, uv1.u, uv1.v, uv2.u, uv2.v, uv3.u, uv3.v, q1.x, q1.y, q2.x, q2.y, q3.x, q3.y);
    }
  }
}

