/**
 * CameraModel.js - Camera intrinsics and extrinsics (FIXED)
 */

import Matrix3 from './Matrix3';

export class CameraIntrinsics {
  constructor(fx, fy, cx, cy) {
    if (!Number.isFinite(fx) || !Number.isFinite(fy) || 
        !Number.isFinite(cx) || !Number.isFinite(cy)) {
      throw new Error('CameraIntrinsics requires finite values');
    }

    this.fx = fx;
    this.fy = fy;
    this.cx = cx;
    this.cy = cy;

    this.matrix = new Matrix3([
      fx, 0, cx,
      0, fy, cy,
      0, 0, 1
    ]);
  }

  /**
   * Create intrinsics from field of view (FOV) and image dimensions.
   */
  static fromFOV(fovDegrees, imageWidth, imageHeight) {
    if (!Number.isFinite(fovDegrees) || fovDegrees <= 0 || fovDegrees >= 180) {
      throw new Error('Invalid FOV');
    }

    if (!Number.isFinite(imageWidth) || imageWidth <= 0) {
      throw new Error('Invalid image width');
    }

    if (!Number.isFinite(imageHeight) || imageHeight <= 0) {
      throw new Error('Invalid image height');
    }

    const fovRad = fovDegrees * Math.PI / 180;
    const focalLength = imageWidth / (2 * Math.tan(fovRad / 2));

    return new CameraIntrinsics(
      focalLength,
      focalLength,
      imageWidth / 2,
      imageHeight / 2
    );
  }

  getMatrix() {
    return this.matrix;
  }
}

export class CameraExtrinsics {
  constructor(rotation, translation) {
    if (!Array.isArray(rotation) || rotation.length !== 3 ||
        !rotation.every(row => Array.isArray(row) && row.length === 3)) {
      throw new Error('rotation must be a 3x3 array');
    }

    if (!Array.isArray(translation) || translation.length !== 3) {
      throw new Error('translation must be a 3-element array');
    }

    // Validate all values are finite
    if (!rotation.flat().every(v => Number.isFinite(v))) {
      throw new Error('Rotation matrix contains non-finite values');
    }

    if (!translation.every(v => Number.isFinite(v))) {
      throw new Error('Translation vector contains non-finite values');
    }

    this.rotation = rotation;
    this.translation = translation;
  }

  /**
   * Create extrinsics from Euler angles and position.
   */
  static fromEulerAngles(angles, position) {
    const { roll = 0, pitch = 0, yaw = 0 } = angles || {};
    const { x: posX = 0, y: posY = 0, z: posZ = 0 } = position || {};

    // Validate inputs
    if (!Number.isFinite(roll) || !Number.isFinite(pitch) || !Number.isFinite(yaw)) {
      throw new Error('Invalid Euler angles');
    }

    if (!Number.isFinite(posX) || !Number.isFinite(posY) || !Number.isFinite(posZ)) {
      throw new Error('Invalid position');
    }

    // Convert to radians
    const rollRad = roll * Math.PI / 180;
    const pitchRad = pitch * Math.PI / 180;
    const yawRad = yaw * Math.PI / 180;

    // Pre-compute trig values
    const cosRoll = Math.cos(rollRad);
    const sinRoll = Math.sin(rollRad);
    const cosPitch = Math.cos(pitchRad);
    const sinPitch = Math.sin(pitchRad);
    const cosYaw = Math.cos(yawRad);
    const sinYaw = Math.sin(yawRad);

    // Rotation matrices
    const Rz = [
      [cosYaw, -sinYaw, 0],
      [sinYaw, cosYaw, 0],
      [0, 0, 1]
    ];

    const Ry = [
      [cosPitch, 0, sinPitch],
      [0, 1, 0],
      [-sinPitch, 0, cosPitch]
    ];

    const Rx = [
      [1, 0, 0],
      [0, cosRoll, -sinRoll],
      [0, sinRoll, cosRoll]
    ];

    // Combined rotation: R = Rz * Ry * Rx
    const rotation = this.multiplyMatrices(
      this.multiplyMatrices(Rz, Ry),
      Rx
    );

    const translation = [posX, posY, posZ];

    return new CameraExtrinsics(rotation, translation);
  }

  /**
   * Multiply two 3x3 matrices.
   */
  static multiplyMatrices(A, B) {
    const result = Array(3)
      .fill()
      .map(() => Array(3).fill(0));

    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) {
          result[i][j] += A[i][k] * B[k][j];
        }
      }
    }

    return result;
  }

  getRotation() {
    return this.rotation;
  }

  getTranslation() {
    return this.translation;
  }
}