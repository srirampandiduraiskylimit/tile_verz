/**
 * Homography.js - Homography computation
 */

import Matrix3 from './Matrix3';
import { CameraIntrinsics, CameraExtrinsics } from './CameraModel';

function solveLinearSystem(A, b) {
  const n = 8;

  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(A[j][i]) > Math.abs(A[maxRow][i])) {
        maxRow = j;
      }
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];

    const pivot = A[i][i];
    if (Math.abs(pivot) < 1e-10) {
      throw new Error('Homography solve failed — degenerate quad.');
    }

    for (let j = i; j < n; j++) {
      A[i][j] /= pivot;
    }
    b[i] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = A[r][i];
      for (let c = i; c < n; c++) {
        A[r][c] -= factor * A[i][c];
      }
      b[r] -= factor * b[i];
    }
  }

  return b;
}

export default class Homography {
  constructor(matrix) {
    this.matrix = matrix;
  }

  static fromQuad(quad) {
    const [p0, p1, p2, p3] = quad;

    const src = [
      [0, 0], [1, 0], [1, 1], [0, 1]
    ];
    const dst = [
      [p0.x, p0.y],
      [p1.x, p1.y],
      [p2.x, p2.y],
      [p3.x, p3.y]
    ];

    const A = [];
    const b = [];

    for (let i = 0; i < 4; i++) {
      const [xs, ys] = src[i];
      const [xd, yd] = dst[i];

      A.push([xs, ys, 1, 0, 0, 0, -xs * xd, -ys * xd]);
      b.push(xd);

      A.push([0, 0, 0, xs, ys, 1, -xs * yd, -ys * yd]);
      b.push(yd);
    }

    const h = solveLinearSystem(A, b);
    
    return new Homography(new Matrix3([
      h[0], h[1], h[2],
      h[3], h[4], h[5],
      h[6], h[7], 1
    ]));
  }

  static fromCamera(intrinsics, extrinsics, floorHeight = 0) {
    const K = intrinsics.getMatrix().toArray();
    const R = extrinsics.getRotation();
    const t = extrinsics.getTranslation();

    // H = K * [r1, r2, t] for floor plane (z=0)
    const H = new Matrix3([
      K[0][0] * R[0][0] + K[0][1] * R[1][0] + K[0][2] * R[2][0],
      K[0][0] * R[0][1] + K[0][1] * R[1][1] + K[0][2] * R[2][1],
      K[0][0] * t[0] + K[0][1] * t[1] + K[0][2] * t[2],
      
      K[1][0] * R[0][0] + K[1][1] * R[1][0] + K[1][2] * R[2][0],
      K[1][0] * R[0][1] + K[1][1] * R[1][1] + K[1][2] * R[2][1],
      K[1][0] * t[0] + K[1][1] * t[1] + K[1][2] * t[2],
      
      K[2][0] * R[0][0] + K[2][1] * R[1][0] + K[2][2] * R[2][0],
      K[2][0] * R[0][1] + K[2][1] * R[1][1] + K[2][2] * R[2][1],
      K[2][0] * t[0] + K[2][1] * t[1] + K[2][2] * t[2]
    ]);

    return new Homography(H);
  }

  project(x, y, z = 0) {
    return this.matrix.transformPoint(x, y, z);
  }

  projectUV(u, v) {
    return this.matrix.transformPoint(u, v);
  }

  getMatrix() {
    return this.matrix;
  }
}