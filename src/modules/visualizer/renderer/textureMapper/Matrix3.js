/**
 * Matrix3.js - 3x3 Matrix operations (FIXED)
 */

export default class Matrix3 {
  constructor(values) {
    if (!Array.isArray(values) || values.length !== 9) {
      throw new Error('Matrix3 requires an array of 9 numbers');
    }
    // Validate all values are finite
    if (!values.every(v => Number.isFinite(v))) {
      throw new Error('Matrix3 values must all be finite numbers');
    }
    this.values = values;
  }

  toArray() {
    return [
      [this.values[0], this.values[1], this.values[2]],
      [this.values[3], this.values[4], this.values[5]],
      [this.values[6], this.values[7], this.values[8]],
    ];
  }

  /**
   * Transform a 2D or 3D point through the matrix.
   * Handles perspective division for homogeneous coordinates.
   */
  transformPoint(x, y, z = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      console.warn('Invalid point coordinates:', { x, y, z });
      return { x: 0, y: 0 };
    }

    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = this.values;

    // Apply matrix transformation
    const tx = m0 * x + m1 * y + m2 * z;
    const ty = m3 * x + m4 * y + m5 * z;
    const tw = m6 * x + m7 * y + m8 * z;

    // Perspective division
    if (Math.abs(tw) < 1e-10) {
      console.warn('Perspective division by near-zero:', tw);
      return { x: Infinity, y: Infinity };
    }

    return {
      x: tx / tw,
      y: ty / tw,
    };
  }

  /**
   * Compute the inverse of this matrix.
   */
  inverse() {
    const [a, b, c, d, e, f, g, h, i] = this.values;

    // Compute cofactors
    const A = e * i - f * h;
    const B = f * g - d * i;
    const C = d * h - e * g;
    const D = c * h - b * i;
    const E = a * i - c * g;
    const F = b * g - a * h;
    const G = b * f - c * e;
    const H = c * d - a * f;
    const I = a * e - b * d;

    // Compute determinant
    const det = a * A + b * B + c * C;

    if (Math.abs(det) < 1e-10) {
      console.warn('Matrix is singular, cannot invert. Determinant:', det);
      return null;
    }

    const invDet = 1 / det;

    return new Matrix3([
      A * invDet,
      D * invDet,
      G * invDet,
      B * invDet,
      E * invDet,
      H * invDet,
      C * invDet,
      F * invDet,
      I * invDet,
    ]);
  }

  /**
   * Multiply this matrix by another.
   */
  multiply(other) {
    if (!other || !Array.isArray(other.values)) {
      throw new Error('multiply() requires another Matrix3 instance');
    }

    const a = this.values;
    const b = other.values;

    return new Matrix3([
      a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
      a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
      a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
      a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
      a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
      a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
      a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
      a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
      a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
    ]);
  }
}