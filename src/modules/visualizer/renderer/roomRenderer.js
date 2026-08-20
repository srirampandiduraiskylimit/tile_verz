export function renderRoomLayers(ctx, {
  roomImage,
  width,
  height,
  surfaces,
  getSurfaceLayer,
  shadowBlender,
  reflectionPass,
  selectedSurfaceId,
  hoveredSurfaceId,
  tileOpacity = 0.97,
  dimOpacity = 0,
  surfaceOverlayEnabled = true,
  combinedMaskBuffer,
}) {
  if (!ctx || !roomImage || !width || !height) return;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(roomImage, 0, 0, width, height);

  const activeMasks = [];
  for (const surface of surfaces || []) {
    const layer = getSurfaceLayer?.(surface.id);
    if (!layer) continue;
    ctx.globalAlpha = tileOpacity;
    ctx.drawImage(layer, 0, 0, width, height);
    ctx.globalAlpha = 1;
    activeMasks.push(surface.mask || layer);
  }

  if (shadowBlender?.ready) {
    if (activeMasks.length > 0) {
      const combinedMask = combinedMaskBuffer || document.createElement('canvas');
      if (combinedMask.width !== width || combinedMask.height !== height) {
        combinedMask.width = width;
        combinedMask.height = height;
      }
      const mCtx = combinedMask.getContext('2d');
      mCtx.clearRect(0, 0, width, height);
      for (const m of activeMasks) {
        mCtx.drawImage(m, 0, 0, width, height);
      }
      shadowBlender.applyToComposite(ctx, width, height, null, null, combinedMask);
    }
  }

  if (reflectionPass?.enabled) {
    for (const surface of surfaces || []) {
      if (surface.type !== 'floor') continue;
      const layer = getSurfaceLayer?.(surface.id);
      if (!layer) continue;
      const reflection = reflectionPass.render(layer, surface.mask, width, height);
      if (!reflection) continue;
      // Commercial-like glossy reflection blend.
      ctx.globalAlpha = 0.15;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(reflection, 0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  if (!surfaceOverlayEnabled) return;

  if (selectedSurfaceId) {
    const selected = surfaces?.find((s) => s.id === selectedSurfaceId);
    if (selected?.mask) {
      const overlay = document.createElement('canvas');
      overlay.width = width;
      overlay.height = height;
      const o = overlay.getContext('2d');
      o.fillStyle = `rgba(0,0,0,${dimOpacity})`;
      o.fillRect(0, 0, width, height);
      o.globalCompositeOperation = 'destination-out';
      o.drawImage(selected.mask, 0, 0, width, height);
      o.globalCompositeOperation = 'source-over';
      ctx.drawImage(overlay, 0, 0, width, height);
    }
  } else if (hoveredSurfaceId) {
    const hovered = surfaces?.find((s) => s.id === hoveredSurfaceId);
    if (hovered?.mask) {
      const overlay = document.createElement('canvas');
      overlay.width = width;
      overlay.height = height;
      const o = overlay.getContext('2d');
      o.fillStyle = 'rgba(0,0,0,0)';
      o.fillRect(0, 0, width, height);
      o.globalCompositeOperation = 'destination-out';
      o.drawImage(hovered.mask, 0, 0, width, height);
      o.globalCompositeOperation = 'source-over';
      ctx.drawImage(overlay, 0, 0, width, height);
    }
  }
}

