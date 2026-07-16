export class Homography {
  static computeHomography(srcPoints, dstPoints) {
    const n = srcPoints.length;
    if (n < 4) throw new Error('At least 4 points required');
    
    const A = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = srcPoints[i];
      const [u, v] = dstPoints[i];
      
      A.push([-x, -y, -1, 0, 0, 0, u*x, u*y, u]);
      A.push([0, 0, 0, -x, -y, -1, v*x, v*y, v]);
    }
    
    const [U, S, V] = this._svd(A);
    const h = V[V.length - 1];
    return [
      [h[0], h[1], h[2]],
      [h[3], h[4], h[5]],
      [h[6], h[7], h[8]]
    ];
  }
  
  static invertHomography(H) {
    const det = H[0][0] * (H[1][1] * H[2][2] - H[1][2] * H[2][1]) -
                H[0][1] * (H[1][0] * H[2][2] - H[1][2] * H[2][0]) +
                H[0][2] * (H[1][0] * H[2][1] - H[1][1] * H[2][0]);
    
    if (Math.abs(det) < 1e-10) throw new Error('Singular matrix');
    
    const invDet = 1 / det;
    return [
      [
        (H[1][1] * H[2][2] - H[1][2] * H[2][1]) * invDet,
        (H[0][2] * H[2][1] - H[0][1] * H[2][2]) * invDet,
        (H[0][1] * H[1][2] - H[0][2] * H[1][1]) * invDet
      ],
      [
        (H[1][2] * H[2][0] - H[1][0] * H[2][2]) * invDet,
        (H[0][0] * H[2][2] - H[0][2] * H[2][0]) * invDet,
        (H[0][2] * H[1][0] - H[0][0] * H[1][2]) * invDet
      ],
      [
        (H[1][0] * H[2][1] - H[1][1] * H[2][0]) * invDet,
        (H[0][1] * H[2][0] - H[0][0] * H[2][1]) * invDet,
        (H[0][0] * H[1][1] - H[0][1] * H[1][0]) * invDet
      ]
    ];
  }
  
  static projectPoint(H, x, y) {
    const w = H[2][0] * x + H[2][1] * y + H[2][2];
    if (Math.abs(w) < 1e-10) return { x: Infinity, y: Infinity };
    return {
      x: (H[0][0] * x + H[0][1] * y + H[0][2]) / w,
      y: (H[1][0] * x + H[1][1] * y + H[1][2]) / w
    };
  }
  
  static multiply(A, B) {
    const C = [[0,0,0],[0,0,0],[0,0,0]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) {
          C[i][j] += A[i][k] * B[k][j];
        }
      }
    }
    return C;
  }
  
  static _svd(matrix) {
    const n = matrix.length;
    const m = matrix[0]?.length || 0;
    
    const ATA = Array(m).fill().map(() => Array(m).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        for (let k = 0; k < n; k++) {
          ATA[i][j] += matrix[k][i] * matrix[k][j];
        }
      }
    }
    
    const V = this._powerIteration(ATA);
    return [null, null, V];
  }
  
  static _powerIteration(A) {
    const n = A.length;
    const eigenVectors = [];
    const remaining = A.map(row => [...row]);
    
    for (let k = 0; k < n; k++) {
      let v = Array(n).fill(1);
      for (let iter = 0; iter < 100; iter++) {
        let w = Array(n).fill(0);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            w[i] += remaining[i][j] * v[j];
          }
        }
        const norm = Math.sqrt(w.reduce((s, x) => s + x*x, 0));
        v = w.map(x => x / norm);
      }
      
      const eigVec = v;
      eigenVectors.push(eigVec);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          remaining[i][j] -= v[i] * v[j];
        }
      }
    }
    
    return eigenVectors.map((v, i) => {
      let ev = 0;
      for (let j = 0; j < n; j++) {
        ev += v[j] * A[j][i] * v[j];
      }
      return { value: ev, vector: v };
    }).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      .map(item => item.vector);
  }
}

export function computeHomography(srcPoints, dstPoints) {
  return Homography.computeHomography(srcPoints, dstPoints);
}

export function invertHomography(H) {
  return Homography.invertHomography(H);
}

export function projectPoint(H, x, y) {
  return Homography.projectPoint(H, x, y);
}