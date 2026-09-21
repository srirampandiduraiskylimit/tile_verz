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
  tileOpacity = 1.0,
  dimOpacity = 0,
  surfaceOverlayEnabled = true,
  combinedMaskBuffer,
}) {
  if (!ctx || !roomImage || !width || !height) return;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(roomImage, 0, 0, width, height);

  // ── Render Tile Layers (100% Pure Exact Original Catalog Color) ─────────
  for (const surface of surfaces || []) {
    const layer = getSurfaceLayer?.(surface.id);
    if (!layer) continue;
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0, width, height);
  }

  // ── High-Gloss Photorealistic Reflection Pass (All Room Categories) ─────────
  if (reflectionPass && reflectionPass.enabled) {
    // Build full room scene composite (room photo + tiled wall layers) for photorealistic floor reflections
    let fullSceneCanvas = document.createElement('canvas');
    fullSceneCanvas.width = width;
    fullSceneCanvas.height = height;
    const fsCtx = fullSceneCanvas.getContext('2d');
    fsCtx.drawImage(roomImage, 0, 0, width, height);

    for (const s of surfaces || []) {
      const rawId = `${s.id || ''} ${s.label || ''} ${s.type || ''}`.toLowerCase();
      const isFloorSurf = s.type === 'floor' || rawId.includes('floor') || s.id === 'f' || s.id === 'floor';
      if (!isFloorSurf) {
        const wLayer = getSurfaceLayer?.(s.id);
        if (wLayer) fsCtx.drawImage(wLayer, 0, 0, width, height);
      }
    }

    for (const surface of surfaces || []) {
      const layer = getSurfaceLayer?.(surface.id);
      if (!layer || !surface.mask) continue;
      const rawId = `${surface.id || ''} ${surface.label || ''} ${surface.type || ''}`.toLowerCase();
      const isFloor = surface.type === 'floor' || rawId.includes('floor') || surface.id === 'f' || surface.id === 'floor';

      const reflectionSource = isFloor ? fullSceneCanvas : layer;

      const res = reflectionPass.render(reflectionSource, surface.mask, width, height, isFloor);
      const reflectionCanvas = res?.reflection || res;
      const sheenCanvas = res?.sheen;

      if (reflectionCanvas && isFloor) {
        ctx.save();
        const baseOpacity = reflectionPass.opacity || 0.55;

        // Layer A: Mirror reflection highlights (soft-light preserves 100% exact floor tile catalog colors)
        ctx.globalAlpha = baseOpacity * 0.80;
        ctx.globalCompositeOperation = 'soft-light';
        ctx.drawImage(reflectionCanvas, 0, 0, width, height);

        // Layer B: Specular screen highlight reflection (glistening light sources)
        ctx.globalAlpha = baseOpacity * 0.40;
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(reflectionCanvas, 0, 0, width, height);

        // Layer C: Specular clearcoat glaze sheen glare (soft window light glass glaze)
        if (sheenCanvas) {
          ctx.globalAlpha = 0.33;
          ctx.globalCompositeOperation = 'screen';
          ctx.drawImage(sheenCanvas, 0, 0, width, height);

          ctx.globalAlpha = 0.24;
          ctx.globalCompositeOperation = 'soft-light';
          ctx.drawImage(sheenCanvas, 0, 0, width, height);
        }

        ctx.restore();
      } else if (!isFloor) {
        // Wall clearcoat glaze & specular sheen (soft-light & light screen preserve 100% exact wall tile catalog colors)
        ctx.save();
        const wallBaseOpacity = reflectionPass.opacity || 0.55;

        if (reflectionCanvas) {
          ctx.globalAlpha = wallBaseOpacity * 0.40;
          ctx.globalCompositeOperation = 'soft-light';
          ctx.drawImage(reflectionCanvas, 0, 0, width, height);
        }

        if (sheenCanvas) {
          ctx.globalAlpha = 0.28;
          ctx.globalCompositeOperation = 'screen';
          ctx.drawImage(sheenCanvas, 0, 0, width, height);

          ctx.globalAlpha = 0.22;
          ctx.globalCompositeOperation = 'soft-light';
          ctx.drawImage(sheenCanvas, 0, 0, width, height);
        }

        ctx.restore();
      }
    }
  }

  // ── Preserve & Reblend Original Room Shadows & Lighting (ShadowBlender Final Pass) ─────
  if (shadowBlender && shadowBlender.ready) {
    for (const surface of surfaces || []) {
      const layer = getSurfaceLayer?.(surface.id);
      if (!layer || !surface.mask) continue;
      shadowBlender.applyToComposite(ctx, width, height, surface.mask);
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
