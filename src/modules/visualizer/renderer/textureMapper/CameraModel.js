export class CameraModel {
  constructor() {
    this.position = [0, 0, 10];
    this.target = [0, 0, 0];
    this.up = [0, 1, 0];
    this.fov = Math.PI / 4;
    this.aspect = 1;
    this.near = 0.1;
    this.far = 1000;
    this.intrinsics = null;
    this.extrinsics = null;
    this.projectionMatrix = null;
    this.viewMatrix = null;
    this._updateMatrices();
  }
  
  setPosition(x, y, z) {
    this.position = [x, y, z];
    this._updateMatrices();
  }
  
  setTarget(x, y, z) {
    this.target = [x, y, z];
    this._updateMatrices();
  }
  
  setUp(x, y, z) {
    this.up = [x, y, z];
    this._updateMatrices();
  }
  
  setFOV(degrees) {
    this.fov = degrees * Math.PI / 180;
    this._updateMatrices();
  }
  
  setAspect(aspect) {
    this.aspect = aspect;
    this._updateMatrices();
  }
  
  setNearFar(near, far) {
    this.near = near;
    this.far = far;
    this._updateMatrices();
  }
  
  _updateMatrices() {
    this.viewMatrix = this._computeViewMatrix();
    this.projectionMatrix = this._computeProjectionMatrix();
    this.extrinsics = this.viewMatrix;
    this.intrinsics = this.projectionMatrix;
  }
  
  _computeViewMatrix() {
    const [px, py, pz] = this.position;
    const [tx, ty, tz] = this.target;
    const [ux, uy, uz] = this.up;
    
    const fx = tx - px;
    const fy = ty - py;
    const fz = tz - pz;
    const flen = Math.sqrt(fx*fx + fy*fy + fz*fz);
    const f = [fx/flen, fy/flen, fz/flen];
    
    let rx = uy * fz - uz * fy;
    let ry = uz * fx - ux * fz;
    let rz = ux * fy - uy * fx;
    const rlen = Math.sqrt(rx*rx + ry*ry + rz*rz);
    const r = [rx/rlen, ry/rlen, rz/rlen];
    
    const u = [
      f[1] * r[2] - f[2] * r[1],
      f[2] * r[0] - f[0] * r[2],
      f[0] * r[1] - f[1] * r[0]
    ];
    
    return [
      [r[0], r[1], r[2], -(r[0]*px + r[1]*py + r[2]*pz)],
      [u[0], u[1], u[2], -(u[0]*px + u[1]*py + u[2]*pz)],
      [-f[0], -f[1], -f[2], f[0]*px + f[1]*py + f[2]*pz],
      [0, 0, 0, 1]
    ];
  }
  
  _computeProjectionMatrix() {
    const f = 1 / Math.tan(this.fov / 2);
    const a = this.aspect;
    const n = this.near;
    const fv = this.far;
    
    return [
      [f/a, 0, 0, 0],
      [0, f, 0, 0],
      [0, 0, (fv + n) / (n - fv), 2*fv*n / (n - fv)],
      [0, 0, -1, 0]
    ];
  }
  
  projectPoint(point) {
    const [x, y, z] = point;
    
    const V = this.viewMatrix;
    const vx = V[0][0]*x + V[0][1]*y + V[0][2]*z + V[0][3];
    const vy = V[1][0]*x + V[1][1]*y + V[1][2]*z + V[1][3];
    const vz = V[2][0]*x + V[2][1]*y + V[2][2]*z + V[2][3];
    const vw = V[3][0]*x + V[3][1]*y + V[3][2]*z + V[3][3];
    
    const P = this.projectionMatrix;
    const px = P[0][0]*vx + P[0][1]*vy + P[0][2]*vz + P[0][3]*vw;
    const py = P[1][0]*vx + P[1][1]*vy + P[1][2]*vz + P[1][3]*vw;
    const pz = P[2][0]*vx + P[2][1]*vy + P[2][2]*vz + P[2][3]*vw;
    const pw = P[3][0]*vx + P[3][1]*vy + P[3][2]*vz + P[3][3]*vw;
    
    if (Math.abs(pw) < 1e-10) return null;
    
    return {
      x: px / pw,
      y: py / pw,
      z: pz / pw,
      w: pw
    };
  }
  
  unprojectPoint(screenX, screenY, depth = 1) {
    const P = this.projectionMatrix;
    const detP = this._det4x4(P);
    if (Math.abs(detP) < 1e-10) return null;
    
    const PInv = this._inv4x4(P);
    const ndcX = (screenX / this.aspect) * 2 - 1;
    const ndcY = (screenY) * 2 - 1;
    
    const vx = PInv[0][0]*ndcX + PInv[0][1]*ndcY + PInv[0][2]*depth + PInv[0][3];
    const vy = PInv[1][0]*ndcX + PInv[1][1]*ndcY + PInv[1][2]*depth + PInv[1][3];
    const vz = PInv[2][0]*ndcX + PInv[2][1]*ndcY + PInv[2][2]*depth + PInv[2][3];
    const vw = PInv[3][0]*ndcX + PInv[3][1]*ndcY + PInv[3][2]*depth + PInv[3][3];
    
    const V = this.viewMatrix;
    const detV = this._det4x4(V);
    if (Math.abs(detV) < 1e-10) return null;
    
    const VInv = this._inv4x4(V);
    const wx = VInv[0][0]*vx + VInv[0][1]*vy + VInv[0][2]*vz + VInv[0][3]*vw;
    const wy = VInv[1][0]*vx + VInv[1][1]*vy + VInv[1][2]*vz + VInv[1][3]*vw;
    const wz = VInv[2][0]*vx + VInv[2][1]*vy + VInv[2][2]*vz + VInv[2][3]*vw;
    const ww = VInv[3][0]*vx + VInv[3][1]*vy + VInv[3][2]*vz + VInv[3][3]*vw;
    
    if (Math.abs(ww) < 1e-10) return null;
    
    return { x: wx/ww, y: wy/ww, z: wz/ww };
  }
  
  _det4x4(m) {
    return m[0][0]*(m[1][1]*(m[2][2]*m[3][3] - m[2][3]*m[3][2]) -
                    m[1][2]*(m[2][1]*m[3][3] - m[2][3]*m[3][1]) +
                    m[1][3]*(m[2][1]*m[3][2] - m[2][2]*m[3][1])) -
           m[0][1]*(m[1][0]*(m[2][2]*m[3][3] - m[2][3]*m[3][2]) -
                    m[1][2]*(m[2][0]*m[3][3] - m[2][3]*m[3][0]) +
                    m[1][3]*(m[2][0]*m[3][2] - m[2][2]*m[3][0])) +
           m[0][2]*(m[1][0]*(m[2][1]*m[3][3] - m[2][3]*m[3][1]) -
                    m[1][1]*(m[2][0]*m[3][3] - m[2][3]*m[3][0]) +
                    m[1][3]*(m[2][0]*m[3][1] - m[2][1]*m[3][0])) -
           m[0][3]*(m[1][0]*(m[2][1]*m[3][2] - m[2][2]*m[3][1]) -
                    m[1][1]*(m[2][0]*m[3][2] - m[2][2]*m[3][0]) +
                    m[1][2]*(m[2][0]*m[3][1] - m[2][1]*m[3][0]));
  }
  
  _inv4x4(m) {
    const det = this._det4x4(m);
    if (Math.abs(det) < 1e-10) return null;
    
    const invDet = 1 / det;
    const result = Array(4).fill().map(() => Array(4).fill(0));
    
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const sub = Array(3).fill().map(() => Array(3).fill(0));
        let subI = 0;
        for (let r = 0; r < 4; r++) {
          if (r === i) continue;
          let subJ = 0;
          for (let c = 0; c < 4; c++) {
            if (c === j) continue;
            sub[subI][subJ] = m[r][c];
            subJ++;
          }
          subI++;
        }
        const cofactor = (i + j) % 2 === 0 ? 1 : -1;
        result[j][i] = cofactor * this._det3x3(sub) * invDet;
      }
    }
    return result;
  }
  
  _det3x3(m) {
    return m[0][0]*(m[1][1]*m[2][2] - m[1][2]*m[2][1]) -
           m[0][1]*(m[1][0]*m[2][2] - m[1][2]*m[2][0]) +
           m[0][2]*(m[1][0]*m[2][1] - m[1][1]*m[2][0]);
  }
  
  getViewMatrix() {
    return this.viewMatrix;
  }
  
  getProjectionMatrix() {
    return this.projectionMatrix;
  }
  
  getIntrinsics() {
    return this.intrinsics;
  }
  
  getExtrinsics() {
    return this.extrinsics;
  }
}

export function createCameraModel() {
  return new CameraModel();
}