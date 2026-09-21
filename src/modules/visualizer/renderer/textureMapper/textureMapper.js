/**
 * textureMapper.js - Main texture mapping class
 */

import Homography from './Homography';
import { CameraIntrinsics, CameraExtrinsics } from './CameraModel';
import PerspectiveMesh from './PerspectiveMesh';
import TriangleRasterizer from './TriangleRasterizer';

export const ROOM_CALIBRATION_FT = {
  width: 12,  // feet
  height: 12  // feet
};

export class TextureMapper {
  constructor(ctx, patternCanvas) {
    this.ctx = ctx;
    this.patternCanvas = patternCanvas;
    this.rasterizer = new TriangleRasterizer(ctx, patternCanvas);
    
    // Default camera parameters
    this.camera = {
      height: 1600,
      pitch: 45,
      yaw: 0,
      roll: 0,
      fov: 60
    };
  }

  setCamera(height, pitch = 45, yaw = 0, roll = 0) {
    this.camera.height = height;
    this.camera.pitch = pitch;
    this.camera.yaw = yaw;
    this.camera.roll = roll;
    return this;
  }

  setFOV(fovDegrees) {
    this.camera.fov = fovDegrees;
    return this;
  }

  mapQuad(quad, options = {}) {
    const {
      repeatsX = 8,
      repeatsY = 8,
      subdivisions = 40,
      layout = 'straight',
      rotationDeg = 0,
      useCamera = false
    } = options;

    if (!quad || quad.length < 4) return;

    let activeQuad = quad;

    // Apply rotation if needed
    if (Math.abs(rotationDeg) > 0.01) {
      const cx = quad.reduce((sum, p) => sum + p.x, 0) / 4;
      const cy = quad.reduce((sum, p) => sum + p.y, 0) / 4;
      const rad = rotationDeg * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      
      activeQuad = quad.map(p => ({
        x: cx + (p.x - cx) * cos - (p.y - cy) * sin,
        y: cy + (p.x - cx) * sin + (p.y - cy) * cos
      }));
    }

    // Create homography
    let homography;
    if (useCamera) {
      const intrinsics = CameraIntrinsics.fromFOV(
        this.camera.fov,
        this.ctx.canvas.width,
        this.ctx.canvas.height
      );
      
      const extrinsics = CameraExtrinsics.fromEulerAngles(
        { 
          roll: this.camera.roll, 
          pitch: this.camera.pitch, 
          yaw: this.camera.yaw 
        },
        { 
          x: 0, 
          y: this.camera.height, 
          z: 0 
        }
      );
      
      homography = Homography.fromCamera(intrinsics, extrinsics, 0);
    } else {
      homography = Homography.fromQuad(activeQuad);
    }

    // Generate mesh
    const meshGenerator = new PerspectiveMesh(homography);
    const mesh = meshGenerator.generate({
      repeatsX,
      repeatsY,
      subdivisions,
      layout
    });

    // Render
    this.rasterizer.drawMesh(mesh);
  }

  mapFloor(quad, tilesX = 8, tilesY = 8) {
    this.mapQuad(quad, {
      repeatsX: tilesX,
      repeatsY: tilesY,
      subdivisions: 50,
      layout: 'straight',
      useCamera: true
    });
  }

  mapWall(quad, tilesX = 8, tilesY = 8) {
    this.mapQuad(quad, {
      repeatsX: tilesX,
      repeatsY: tilesY,
      subdivisions: 40,
      layout: 'straight',
      useCamera: true
    });
  }

  mapBrick(quad, bricksX = 8, bricksY = 8) {
    this.mapQuad(quad, {
      repeatsX: bricksX,
      repeatsY: bricksY,
      subdivisions: 60,
      layout: 'brick',
      useCamera: true
    });
  }

  mapHerringbone(quad, tilesX = 8, tilesY = 8) {
    this.mapQuad(quad, {
      repeatsX: tilesX,
      repeatsY: tilesY,
      subdivisions: 60,
      layout: 'herringbone',
      useCamera: true
    });
  }

  static isValidQuad(quad) {
    return (
      Array.isArray(quad) &&
      quad.length === 4 &&
      quad.every(p => 
        p && 
        typeof p.x === 'number' && 
        typeof p.y === 'number' && 
        isFinite(p.x) && 
        isFinite(p.y)
      )
    );
  }
}

export function computeSurfaceRepeats(config) {
  const {
    quad = [],
    roomWidth,
    roomHeight,
    patternWidth,
    patternHeight,
    tileSizeMm,
    rowCount,
    columnCount,
    layout = "straight",
    surfaceType,
    patternPhysicalHeightMm,
    patternBandCount,
    wallMaxTileCourses,
    aspectRatioCalibrate = false
  } = config;

  // If explicit row/column counts are provided, use them
  if (rowCount !== undefined && columnCount !== undefined) {
    return { x: columnCount, y: rowCount };
  }

  let repeatsX = 8;
  let repeatsY = 8;

  if (tileSizeMm && quad && quad.length >= 4) {
    const [p0, p1, p2, p3] = quad;
    
    // Calculate actual dimensions of the quad
    const quadWidth = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const quadHeight = Math.hypot(p3.x - p0.x, p3.y - p0.y);
    
    // Calculate pixel-to-mm ratio based on room dimensions
    const pixelsPerMm = Math.max(
      quadWidth / roomWidth,
      quadHeight / roomHeight
    );
    
    // Calculate repeats based on tile size
    repeatsX = Math.max(1, Math.ceil(quadWidth / (tileSizeMm * pixelsPerMm)));
    repeatsY = Math.max(1, Math.ceil(quadHeight / (tileSizeMm * pixelsPerMm)));
  } else if (patternWidth && patternHeight) {
    // Default to pattern-based repeats
    repeatsX = Math.max(1, Math.floor(roomWidth / patternWidth));
    repeatsY = Math.max(1, Math.floor(roomHeight / patternHeight));
  }

  // Apply any layout-specific adjustments
  if (layout === 'herringbone') {
    repeatsX = Math.max(2, repeatsX);
    repeatsY = Math.max(2, repeatsY);
  }

  return {
    x: Math.max(1, Math.min(5.5, Math.round(repeatsX))),
    y: Math.max(1, Math.min(4.5, Math.round(repeatsY)))
  };
}

export function drawPatternIntoQuad(ctx, options = {}) {
  const {
    patternCanvas,
    quad,
    roomWidth,
    roomHeight,
    repeatsX = 8,
    repeatsY = 8,
    subdivisions = 32,
    layout = 'straight',
    rotationDeg = 0
  } = options;

  if (!patternCanvas || !quad || quad.length < 4) return;

  const textureMapper = new TextureMapper(ctx, patternCanvas);
  
  textureMapper.mapQuad(quad, {
    repeatsX,
    repeatsY,
    subdivisions,
    layout,
    rotationDeg,
    useCamera: false // Flat rendering for patterns
  });
}

export default TextureMapper;