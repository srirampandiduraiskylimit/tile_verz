/**
 * TriangleRasterizer.js — Canvas2D affine-textured triangle renderer (FIXED)
 *
 * Key fixes:
 *   - Use setTransform() instead of transform() to set absolute matrix
 *   - Ensure pattern is created and applied correctly
 *   - Proper clipping before transform
 *   - Better overdraw handling
 */

export default class TriangleRasterizer {
  constructor(ctx, patternCanvas) {
    if (!ctx || !patternCanvas) {
      throw new Error('TriangleRasterizer requires ctx and patternCanvas');
    }

    this.ctx = ctx;
    this.patternCanvas = patternCanvas;
    this.pw = patternCanvas.width;
    this.ph = patternCanvas.height;

    // Create pattern once and reuse
    try {
      this.pattern = ctx.createPattern(patternCanvas, 'repeat');
      if (!this.pattern) {
        console.warn('Failed to create pattern from canvas');
      }
    } catch (e) {
      console.error('Pattern creation error:', e);
      this.pattern = null;
    }

    // Overdraw margin: 2 tiles on each side
    this._overdraw = 2;
  }

  /** Draw all triangles in a mesh. */
  drawMesh(mesh) {
    if (!mesh || !Array.isArray(mesh.triangles)) {
      console.warn('Invalid mesh provided to drawMesh');
      return;
    }

    for (const tri of mesh.triangles) {
      if (tri && tri.length === 3) {
        this.drawTriangle(tri[0], tri[1], tri[2]);
      }
    }
  }

  /**
   * Draw one affine-textured triangle.
   * Solves for the 2×3 affine matrix from three vertex correspondences.
   */
  drawTriangle(v0, v1, v2) {
    if (!v0 || !v1 || !v2) return;

    const ctx = this.ctx;

    // Validate pattern
    if (!this.pattern) {
      console.warn('Pattern not available, skipping triangle');
      return;
    }

    // Texture (source) pixel coordinates
    const sx0 = v0.u * this.pw;
    const sy0 = v0.v * this.ph;
    const sx1 = v1.u * this.pw;
    const sy1 = v1.v * this.ph;
    const sx2 = v2.u * this.pw;
    const sy2 = v2.v * this.ph;

    // Screen (destination) coordinates
    const dx0 = v0.x;
    const dy0 = v0.y;
    const dx1 = v1.x;
    const dy1 = v1.y;
    const dx2 = v2.x;
    const dy2 = v2.y;

    // Differences relative to vertex 2 (the pivot)
    const dSx02 = sx0 - sx2;
    const dSy02 = sy0 - sy2;
    const dSx12 = sx1 - sx2;
    const dSy12 = sy1 - sy2;

    const denom = dSx02 * dSy12 - dSx12 * dSy02;

    // Skip degenerate triangles
    if (Math.abs(denom) < 1e-6) return;

    const inv = 1 / denom;

    const ddx02 = dx0 - dx2;
    const ddx12 = dx1 - dx2;
    const ddy02 = dy0 - dy2;
    const ddy12 = dy1 - dy2;

    // Affine coefficients mapping texture px → screen px
    // M = [a, c, e]  transforms [tex_x] → [screen_x]
    //     [b, d, f]               [tex_y]   [screen_y]
    const a = (ddx02 * dSy12 - ddx12 * dSy02) * inv;
    const b = (ddy02 * dSy12 - ddy12 * dSy02) * inv;
    const c = -(ddx02 * dSx12 - ddx12 * dSx02) * inv;
    const d = -(ddy02 * dSx12 - ddy12 * dSx02) * inv;
    const e = dx2 - a * sx2 - c * sy2;
    const f = dy2 - b * sx2 - d * sy2;

    try {
      ctx.save();

      // Create clipping region as a triangle
      ctx.beginPath();
      ctx.moveTo(dx0, dy0);
      ctx.lineTo(dx1, dy1);
      ctx.lineTo(dx2, dy2);
      ctx.closePath();
      ctx.clip();

      // Apply the affine transform: texture space → screen space
      // setTransform sets an ABSOLUTE transform (not cumulative)
      ctx.setTransform(a, b, c, d, e, f);

      // Fill the clipped region with pattern
      ctx.fillStyle = this.pattern;

      // Calculate bounds with overdraw
      const od = this._overdraw;
      const overdrawnWidth = this.pw * (od * 2 + 1);
      const overdrawnHeight = this.ph * (od * 2 + 1);

      ctx.fillRect(
        -this.pw * od,
        -this.ph * od,
        overdrawnWidth,
        overdrawnHeight
      );

      ctx.restore();
    } catch (e) {
      console.error('Error drawing triangle:', e);
      ctx.restore();
    }
  }
}