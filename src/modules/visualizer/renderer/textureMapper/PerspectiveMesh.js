/**
 * PerspectiveMesh.js (FIXED)
 *
 * Generates a subdivided perspective mesh from a Homography.
 *
 * Each vertex:   { x, y, u, v }
 * Each triangle: [v0, v1, v2]
 *
 * Supported layouts:
 *   straight   — regular grid (default)
 *   grid       — alias for straight
 *   brick      — horizontal running bond
 *   stack      — vertical stack bond
 *   herringbone — 45° herringbone approximation
 */

export default class PerspectiveMesh {
  constructor(homography) {
    if (!homography) {
      throw new Error('PerspectiveMesh requires a valid Homography instance');
    }
    this.h = homography;
  }

  /**
   * Generate a subdivided perspective mesh.
   *
   * @param {object} opts
   * @param {number} opts.repeatsX — number of tiles in X direction
   * @param {number} opts.repeatsY — number of tiles in Y direction
   * @param {number} opts.subdivisions — grid subdivisions (40–80 recommended)
   * @param {string} opts.layout — 'straight', 'brick', 'stack', or 'herringbone'
   * @param {number} opts.rotationDeg — rotation in degrees (0-360)
   * @returns {object} { vertices, triangles }
   */
  generate({
    repeatsX = 8,
    repeatsY = 8,
    subdivisions = 40,
    layout = 'straight',
    rotationDeg = 0,
  } = {}) {
    // Validate inputs
    if (!Number.isFinite(repeatsX) || repeatsX <= 0) repeatsX = 8;
    if (!Number.isFinite(repeatsY) || repeatsY <= 0) repeatsY = 8;
    if (!Number.isFinite(subdivisions) || subdivisions <= 0) subdivisions = 40;

    // Clamp subdivisions for performance
    subdivisions = Math.min(subdivisions, 200);

    const vertices = [];
    const triangles = [];
    const stride = subdivisions + 1;

    // Convert rotation to radians
    const rotRad = (rotationDeg % 360) * (Math.PI / 180);
    const cosRot = Math.cos(rotRad);
    const sinRot = Math.sin(rotRad);

    // Generate vertices
    for (let yi = 0; yi <= subdivisions; yi++) {
      const vv = yi / subdivisions;

      for (let xi = 0; xi <= subdivisions; xi++) {
        const uu = xi / subdivisions;

        // Project UV coordinates through homography
        const p = this.h.project(uu, vv);

        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
          console.warn(`Invalid projection at (${uu}, ${vv})`);
          vertices.push({ x: 0, y: 0, u: uu, v: vv });
          continue;
        }

        // Initialize UV in tile space
        let u = uu * repeatsX;
        let v = vv * repeatsY;

        // Apply layout-specific UV transformations
        switch (layout) {
          case 'brick':
            // Running bond: odd rows offset by 0.5 tiles
            {
              const tileRow = Math.floor(Math.min(v, repeatsY - 1e-6));
              if (tileRow % 2 === 1) {
                u += 0.5;
              }
            }
            break;

          case 'stack':
            // Stack bond: odd columns offset by 0.5 tiles
            {
              const tileCol = Math.floor(Math.min(u, repeatsX - 1e-6));
              if (tileCol % 2 === 1) {
                v += 0.5;
              }
            }
            break;

          case 'herringbone':
            // 45° herringbone: rotate UV space
            {
              const hu = (u - v) * 0.5;
              const hv = (u + v) * 0.5;
              u = hu;
              v = hv;
            }
            break;

          case 'straight':
          case 'grid':
          default:
            // No UV transformation needed
            break;
        }

        // Apply rotation if specified
        if (rotRad !== 0) {
          const centerU = repeatsX / 2;
          const centerV = repeatsY / 2;
          const duCentered = u - centerU;
          const dvCentered = v - centerV;
          u = centerU + (duCentered * cosRot - dvCentered * sinRot);
          v = centerV + (duCentered * sinRot + dvCentered * cosRot);
        }

        vertices.push({
          x: p.x,
          y: p.y,
          u: u,
          v: v,
        });
      }
    }

    // Generate triangles from quad grid
    for (let yi = 0; yi < subdivisions; yi++) {
      for (let xi = 0; xi < subdivisions; xi++) {
        // Quad indices
        const i0 = yi * stride + xi;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;

        // Ensure all vertices exist
        if (i3 >= vertices.length) {
          console.warn(
            `Vertex index out of bounds: ${i3} >= ${vertices.length}`
          );
          continue;
        }

        const v0 = vertices[i0];
        const v1 = vertices[i1];
        const v2 = vertices[i2];
        const v3 = vertices[i3];

        if (!v0 || !v1 || !v2 || !v3) {
          console.warn('Missing vertex in triangle generation');
          continue;
        }

        // Create two triangles from the quad
        triangles.push([v0, v1, v2]);
        triangles.push([v1, v3, v2]);
      }
    }

    if (vertices.length === 0 || triangles.length === 0) {
      console.warn('Failed to generate mesh with vertices and triangles');
    }

    return {
      vertices,
      triangles,
    };
  }
}