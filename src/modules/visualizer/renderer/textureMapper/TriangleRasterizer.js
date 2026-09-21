export class TriangleRasterizer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.frameBuffer = null;
    this.setSize(width, height);
  }
  
  setSize(width, height) {
    this.width = width;
    this.height = height;
    this.frameBuffer = new Uint8ClampedArray(width * height * 4);
    this.clear();
  }
  
  clear(color = [0, 0, 0, 0]) {
    if (!this.frameBuffer) return;
    const pixels = this.frameBuffer;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = color[0];
      pixels[i+1] = color[1];
      pixels[i+2] = color[2];
      pixels[i+3] = color[3];
    }
  }
  
  rasterizeTriangle(v0, v1, v2, texture, texCoords, sampler = 'bilinear') {
    const minX = Math.max(0, Math.floor(Math.min(v0.x, v1.x, v2.x)));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(v0.x, v1.x, v2.x)));
    const minY = Math.max(0, Math.floor(Math.min(v0.y, v1.y, v2.y)));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(v0.y, v1.y, v2.y)));
    
    const uv0 = (texCoords && texCoords[0]) ? { u: texCoords[0].u ?? texCoords[0].x ?? v0.u ?? 0, v: texCoords[0].v ?? texCoords[0].y ?? v0.v ?? 0 } : { u: v0.u ?? 0, v: v0.v ?? 0 };
    const uv1 = (texCoords && texCoords[1]) ? { u: texCoords[1].u ?? texCoords[1].x ?? v1.u ?? 0, v: texCoords[1].v ?? texCoords[1].y ?? v1.v ?? 0 } : { u: v1.u ?? 0, v: v1.v ?? 0 };
    const uv2 = (texCoords && texCoords[2]) ? { u: texCoords[2].u ?? texCoords[2].x ?? v2.u ?? 0, v: texCoords[2].v ?? texCoords[2].y ?? v2.v ?? 0 } : { u: v2.u ?? 0, v: v2.v ?? 0 };
    
    const area = this._triangleArea(v0, v1, v2);
    if (Math.abs(area) < 1e-10) return;
    
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = { x, y };
        
        const w0 = this._triangleArea(v1, v2, p) / area;
        const w1 = this._triangleArea(v2, v0, p) / area;
        const w2 = 1 - w0 - w1;
        
        if (w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001) {
          const z0 = v0.w || 1;
          const z1 = v1.w || 1;
          const z2 = v2.w || 1;
          
          const w0z = w0 / z0;
          const w1z = w1 / z1;
          const w2z = w2 / z2;
          const sum = w0z + w1z + w2z;
          
          if (sum > 0) {
            const u = (w0z * uv0.u + w1z * uv1.u + w2z * uv2.u) / sum;
            const v = (w0z * uv0.v + w1z * uv1.v + w2z * uv2.v) / sum;
            
            const color = this._sampleTexture(texture, u, v, sampler);
            
            const idx = (y * this.width + x) * 4;
            this.frameBuffer[idx] = color[0];
            this.frameBuffer[idx+1] = color[1];
            this.frameBuffer[idx+2] = color[2];
            this.frameBuffer[idx+3] = color[3];
          }
        }
      }
    }
  }
  
  _triangleArea(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  }
  
  _sampleTexture(texture, u, v, sampler = 'bilinear') {
    if (!texture || !texture.data || texture.data.length === 0) {
      return [200, 200, 200, 255];
    }
    
    const width = texture.width || 1;
    const height = texture.height || 1;
    const data = texture.data;
    
    let uWrap = ((u % 1) + 1) % 1;
    let vWrap = ((v % 1) + 1) % 1;
    
    const x = uWrap * (width - 1);
    const y = vWrap * (height - 1);
    
    if (sampler === 'nearest') {
      const ix = Math.round(Math.min(Math.max(x, 0), width - 1));
      const iy = Math.round(Math.min(Math.max(y, 0), height - 1));
      const idx = (iy * width + ix) * 4;
      return [
        data[idx] || 0,
        data[idx+1] || 0,
        data[idx+2] || 0,
        data[idx+3] || 255
      ];
    } else {
      const ix = Math.floor(Math.min(Math.max(x, 0), width - 1));
      const iy = Math.floor(Math.min(Math.max(y, 0), height - 1));
      const fx = x - ix;
      const fy = y - iy;
      
      const ix1 = Math.min(ix + 1, width - 1);
      const iy1 = Math.min(iy + 1, height - 1);
      
      const getPixel = (px, py) => {
        const idx = (py * width + px) * 4;
        return [
          data[idx] || 0,
          data[idx+1] || 0,
          data[idx+2] || 0,
          data[idx+3] || 255
        ];
      };
      
      const p00 = getPixel(ix, iy);
      const p10 = getPixel(ix1, iy);
      const p01 = getPixel(ix, iy1);
      const p11 = getPixel(ix1, iy1);
      
      return [
        Math.round((1-fx)*(1-fy)*p00[0] + fx*(1-fy)*p10[0] + (1-fx)*fy*p01[0] + fx*fy*p11[0]),
        Math.round((1-fx)*(1-fy)*p00[1] + fx*(1-fy)*p10[1] + (1-fx)*fy*p01[1] + fx*fy*p11[1]),
        Math.round((1-fx)*(1-fy)*p00[2] + fx*(1-fy)*p10[2] + (1-fx)*fy*p01[2] + fx*fy*p11[2]),
        Math.round((1-fx)*(1-fy)*p00[3] + fx*(1-fy)*p10[3] + (1-fx)*fy*p01[3] + fx*fy*p11[3])
      ];
    }
  }
  
  getImageData() {
    return new ImageData(
      new Uint8ClampedArray(this.frameBuffer),
      this.width,
      this.height
    );
  }
}

export function createTriangleRasterizer(width, height) {
  return new TriangleRasterizer(width, height);
}