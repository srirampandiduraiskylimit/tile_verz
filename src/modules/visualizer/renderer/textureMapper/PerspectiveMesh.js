export class PerspectiveMesh {
  constructor(quad, subdivisions = 64, repeatX = 1, repeatY = 1) {
    this.quad = quad;
    this.subdivisions = subdivisions;
    this.repeatX = repeatX;
    this.repeatY = repeatY;
    this.vertices = [];
    this.indices = [];
    this.uvs = [];
    this._generate();
  }
  
  _generate() {
    const [p0, p1, p2, p3] = this.quad;
    const { subdivisions, repeatX, repeatY } = this;
    const verts = [];
    const uvs = [];
    const indices = [];
    
    for (let r = 0; r <= subdivisions; r++) {
      const v = r / subdivisions;
      for (let c = 0; c <= subdivisions; c++) {
        const u = c / subdivisions;
        
        const u0 = 1 - u;
        const v0 = 1 - v;
        
        const x = u0 * v0 * p0.x + u * v0 * p1.x + u * v * p2.x + u0 * v * p3.x;
        const y = u0 * v0 * p0.y + u * v0 * p1.y + u * v * p2.y + u0 * v * p3.y;
        
        const uvU = u * repeatX;
        const uvV = v * repeatY;
        
        verts.push({ 
          x, 
          y, 
          z: 0, 
          u: uvU, 
          v: uvV, 
          w: 1 
        });
        
        uvs.push(uvU, uvV);
      }
    }
    
    const stride = subdivisions + 1;
    for (let r = 0; r < subdivisions; r++) {
      for (let c = 0; c < subdivisions; c++) {
        const idx = r * stride + c;
        const idx1 = idx + 1;
        const idx2 = idx + stride;
        const idx3 = idx + stride + 1;
        
        indices.push(idx, idx1, idx2);
        indices.push(idx1, idx3, idx2);
      }
    }
    
    this.vertices = verts;
    this.uvs = uvs;
    this.indices = indices;
  }
  
  getVertexCount() {
    return this.vertices.length;
  }
  
  getIndexCount() {
    return this.indices.length;
  }
  
  getPositions() {
    return this.vertices.map(v => [v.x, v.y, v.z]).flat();
  }
  
  getUVs() {
    return this.uvs;
  }
  
  getIndices() {
    return this.indices;
  }
  
  getWeightedUVs() {
    return this.vertices.map(v => [v.u / v.w, v.v / v.w, 1 / v.w]).flat();
  }
  
  getVertices() {
    return this.vertices;
  }
}

export function createPerspectiveMesh(quad, subdivisions = 64, repeatX = 1, repeatY = 1) {
  return new PerspectiveMesh(quad, subdivisions, repeatX, repeatY);
}