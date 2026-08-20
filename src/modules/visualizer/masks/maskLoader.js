import { loadImage } from '../../../utils/imagePreloader';

function ensureCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export async function loadMaskCanvas(maskUrl, width, height) {
  if (!maskUrl) return null;
  const img = await loadImage(maskUrl);
  const c = ensureCanvas(width, height);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;
  const totalPixels = pixels.length / 4;

  let transparentCount = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 128) transparentCount++;
  }
  const hasAlphaChannel = transparentCount > totalPixels * 0.001;

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

    let isMaskPixel = false;
    if (hasAlphaChannel) {
      isMaskPixel = a > 30;
    } else {
      isMaskPixel = luminance > 20;
    }

    const nextAlpha = isMaskPixel ? 255 : 0;
    pixels[i] = 255;
    pixels[i + 1] = 255;
    pixels[i + 2] = 255;
    pixels[i + 3] = nextAlpha;
  }
  ctx.putImageData(imageData, 0, 0);
  return c;
}

export function combineMaskWithPolygon(maskCanvas, polygon, width, height) {
  if (!maskCanvas || !polygon?.length) return maskCanvas;
  const out = ensureCanvas(width, height);
  const ctx = out.getContext('2d');
  ctx.drawImage(maskCanvas, 0, 0, width, height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  const p0 = polygon[0];
  ctx.moveTo((p0.x <= 1 ? p0.x * width : p0.x), (p0.y <= 1 ? p0.y * height : p0.y));
  for (let i = 1; i < polygon.length; i++) {
    const p = polygon[i];
    ctx.lineTo((p.x <= 1 ? p.x * width : p.x), (p.y <= 1 ? p.y * height : p.y));
  }
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return out;
}
