import React, { useEffect, useRef, useState } from 'react';

/**
 * TileMagnifierLoupe — High-Definition Crisp Magnifier Glass (No Blur)
 *
 * Tracks cursor over target canvas and renders a 2.5x magnified sub-region
 * on a high-DPI offscreen canvas with crisp anti-aliasing.
 */
export default function TileMagnifierLoupe({
  targetCanvas,
  enabled = true,
  zoomLevel = 2.5,
  loupeSize = 210,
}) {
  const [pos, setPos] = useState({ x: 0, y: 0, visible: false });
  const loupeCanvasRef = useRef(null);

  useEffect(() => {
    if (!enabled || !targetCanvas) {
      setPos((prev) => ({ ...prev, visible: false }));
      return;
    }

    const handlePointerMove = (e) => {
      const rect = targetCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const clientX = e.clientX ?? e.touches?.[0]?.clientX;
      const clientY = e.clientY ?? e.touches?.[0]?.clientY;

      if (
        clientX == null ||
        clientY == null ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        setPos((prev) => ({ ...prev, visible: false }));
        return;
      }

      // Normalized coordinates within canvas element (0..1)
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;

      setPos({
        x: clientX,
        y: clientY,
        relX,
        relY,
        visible: true,
      });

      // Render crisp zoomed sub-region onto loupe canvas
      const loupeCanvas = loupeCanvasRef.current;
      if (!loupeCanvas) return;

      // High-DPI resolution scaling to guarantee zero blur
      const dpr = Math.max(2, window.devicePixelRatio || 1);
      const pixelSize = loupeSize * dpr;
      if (loupeCanvas.width !== pixelSize || loupeCanvas.height !== pixelSize) {
        loupeCanvas.width = pixelSize;
        loupeCanvas.height = pixelSize;
      }

      const ctx = loupeCanvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      try { ctx.imageSmoothingQuality = 'high'; } catch (_) { }

      ctx.clearRect(0, 0, pixelSize, pixelSize);

      const srcW = targetCanvas.width;
      const srcH = targetCanvas.height;

      // Center point on source canvas
      const srcX = relX * srcW;
      const srcY = relY * srcH;

      // Crop dimension on source canvas for desired zoom
      const cropW = (srcW / (targetCanvas.offsetWidth || 1)) * (loupeSize / zoomLevel);
      const cropH = (srcH / (targetCanvas.offsetHeight || 1)) * (loupeSize / zoomLevel);

      const cropX = Math.max(0, Math.min(srcW - cropW, srcX - cropW / 2));
      const cropY = Math.max(0, Math.min(srcH - cropH, srcY - cropH / 2));

      // Clip to circular lens
      ctx.save();
      ctx.beginPath();
      ctx.arc(pixelSize / 2, pixelSize / 2, pixelSize / 2 - 2 * dpr, 0, Math.PI * 2);
      ctx.clip();

      // White background fill
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pixelSize, pixelSize);

      // Draw crisp zoomed tile image without blur
      ctx.drawImage(
        targetCanvas,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        pixelSize,
        pixelSize
      );

      // Add subtle glassy lens reflection highlight
      const glassGrad = ctx.createLinearGradient(0, 0, pixelSize, pixelSize);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      glassGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.04)');
      glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(0, 0, pixelSize, pixelSize);

      ctx.restore();
    };

    const handlePointerLeave = () => {
      setPos((prev) => ({ ...prev, visible: false }));
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [enabled, targetCanvas, zoomLevel, loupeSize]);

  if (!enabled || !pos.visible) return null;

  const radius = loupeSize / 2;

  return (
    <div
      style={{
        position: 'fixed',
        left: `${pos.x - radius}px`,
        top: `${pos.y - radius - 15}px`,
        width: `${loupeSize}px`,
        height: `${loupeSize}px`,
        borderRadius: '50%',
        pointerEvents: 'none',
        zIndex: 9999,
        boxShadow:
          '0 16px 40px rgba(0, 0, 0, 0.45), 0 0 0 3px rgba(255, 255, 255, 0.95), inset 0 0 16px rgba(0, 0, 0, 0.25)',
        border: '3px solid #0f172a',
        background: '#ffffff',
        overflow: 'hidden',
        boxSizing: 'border-box',
        transform: 'scale(1)',
        transition: 'transform 0.1s ease-out',
      }}
    >
      <canvas
        ref={loupeCanvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          borderRadius: '50%',
        }}
      />
      {/* Zoom Level Badge */}
      <div
        style={{
          position: 'absolute',
          bottom: '8px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(15, 23, 42, 0.88)',
          color: '#ffffff',
          padding: '3px 10px',
          borderRadius: '12px',
          fontSize: '10px',
          fontWeight: '700',
          letterSpacing: '0.6px',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.2)',
          whiteSpace: 'nowrap',
        }}
      >
        {zoomLevel}× MAGNIFIER
      </div>
    </div>
  );
}
