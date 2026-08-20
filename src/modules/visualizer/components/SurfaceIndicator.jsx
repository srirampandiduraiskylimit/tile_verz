/**
 * SurfaceIndicator — Floating smart indicators overlaid on the room canvas.
 *
 * Each detected surface gets a circular button with a label that:
 *   - Appears with a spring bounce animation on mount
 *   - Highlights the surface on hover (dims others)
 *   - Locks editing to that surface on click
 *   - Pulses when active
 *
 * Positioned absolutely over the canvas container. The component receives
 * surface data (id, label, centroid) and canvas layout info to transform
 * image-space centroids into screen-space positions.
 *
 * Does NOT live inside the renderer — clean separation of concerns.
 */

import React, { useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ── Coordinate helpers ──────────────────────────────────────────────────────

/**
 * Convert an image-space pixel coordinate to a screen-space position
 * relative to the canvas container, accounting for CSS scaling.
 *
 * @param {{ x: number, y: number }} point — image-space coords
 * @param {{ width: number, height: number }} imageSize — native image dimensions
 * @param {{ width: number, height: number }} canvasRect — CSS rect of the canvas element
 * @param {{ left: number, top: number }} offset — canvas offset within the container
 */
function imageToScreen(point, imageSize, canvasRect, offset = { left: 0, top: 0 }) {
  if (!point || !imageSize.width || !imageSize.height) return { x: 0, y: 0 };
  const scaleX = canvasRect.width / imageSize.width;
  const scaleY = canvasRect.height / imageSize.height;
  return {
    x: point.x * scaleX + offset.left,
    y: point.y * scaleY + offset.top,
  };
}

// ── Animation variants ──────────────────────────────────────────────────────

const indicatorVariants = {
  hidden: { scale: 0, y: 12, opacity: 0 },
  visible: (i) => ({
    scale: 1,
    y: 0,
    opacity: 1,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 20,
      delay: i * 0.08,
    },
  }),
  exit: { scale: 0, opacity: 0, transition: { duration: 0.15 } },
};

const pulseVariants = {
  idle: { scale: 1 },
  active: {
    scale: [1, 1.12, 1],
    transition: { repeat: Infinity, repeatType: 'loop', duration: 1.6, ease: 'easeInOut' },
  },
};

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = {
  root: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    zIndex: 10,
    overflow: 'hidden',
  },
  wrapper: {
    position: 'absolute',
    transform: 'translate(-50%, -50%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    pointerEvents: 'auto',
    cursor: 'pointer',
    userSelect: 'none',
    touchAction: 'manipulation',
    padding: '6px',
  },
  label: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#fff',
    background: 'rgba(15, 23, 42, 0.85)',
    padding: '4px 11px',
    borderRadius: '12px',
    letterSpacing: '0.3px',
    whiteSpace: 'nowrap',
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
    backdropFilter: 'blur(4px)',
    lineHeight: '16px',
  },
  labelActive: {
    background: 'rgba(220, 38, 38, 0.95)',
  },
  circle: {
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    border: '2.5px solid #fff',
    background: 'rgba(15, 23, 42, 0.75)',
    boxShadow: '0 2px 12px rgba(0,0,0,0.30), 0 0 0 1px rgba(255,255,255,0.10)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(4px)',
    transition: 'background 0.2s, border-color 0.2s',
  },
  circleActive: {
    background: 'rgba(220, 38, 38, 0.90)',
    borderColor: '#fff',
    boxShadow: '0 2px 16px rgba(220,38,38,0.5), 0 0 0 1px rgba(255,255,255,0.20)',
  },
  circleHover: {
    background: 'rgba(59, 130, 246, 0.80)',
    borderColor: '#fff',
  },
  // Pencil / edit icon (SVG inline)
  icon: {
    width: '13px',
    height: '13px',
    fill: 'none',
    stroke: '#fff',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
};

// ── Tiny pencil icon ────────────────────────────────────────────────────────

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" style={styles.icon}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

// ── Component ───────────────────────────────────────────────────────────────

const SurfaceIndicator = React.memo(function SurfaceIndicator({
  surfaces = [],
  selectedId,
  hoveredId,
  imageSize = { width: 1, height: 1 },
  canvasRect = { width: 1, height: 1 },
  canvasOffset = { left: 0, top: 0 },
  onHover,
  onClick,
}) {
  const handleHoverStart = useCallback((id) => { onHover?.(id); }, [onHover]);
  const handleHoverEnd = useCallback(() => { onHover?.(null); }, [onHover]);
  const handleClick = useCallback((id) => { onClick?.(id); }, [onClick]);

  const items = useMemo(() => {
    const leftOffset = canvasOffset?.left || 0;
    const topOffset = canvasOffset?.top || 0;
    const cWidth = canvasRect?.width || 1;
    const cHeight = canvasRect?.height || 1;

    // Safety margins so indicators float comfortably inside the room photo
    const padX = Math.min(30, cWidth * 0.05);
    const padTop = Math.min(30, cHeight * 0.05);
    const padBottom = Math.min(40, cHeight * 0.06);

    const minGap = 48; // px
    const bounds = {
      minX: leftOffset + padX,
      minY: topOffset + padTop,
      maxX: Math.max(leftOffset + padX, leftOffset + cWidth - padX),
      maxY: Math.max(topOffset + padTop, topOffset + cHeight - padBottom),
    };

    const baseItems = surfaces.map((s) => {
      const raw = `${s?.id || ''} ${s?.label || ''} ${s?.type || ''}`.toLowerCase();
      const isFloor = raw.includes('floor') || raw.includes('ground');

      let centroid = s.centroid;
      // Fallback centroid if missing, zero, or invalid numbers so indicators ALWAYS show
      if (!centroid || isNaN(centroid.x) || isNaN(centroid.y) || (centroid.x === 0 && centroid.y === 0)) {
        const imgW = imageSize.width || 800;
        const imgH = imageSize.height || 600;
        if (isFloor) {
          centroid = { x: imgW * 0.5, y: imgH * 0.62 };
        } else if (raw.includes('left')) {
          centroid = { x: imgW * 0.25, y: imgH * 0.40 };
        } else if (raw.includes('right')) {
          centroid = { x: imgW * 0.75, y: imgH * 0.40 };
        } else {
          centroid = { x: imgW * 0.5, y: imgH * 0.35 };
        }
      }

      let screenPos = imageToScreen(centroid, imageSize, canvasRect, canvasOffset);

      // ── CRITICAL FIX: Floor Indicator Top Positioning ────────────────────────
      // Shift floor surface indicator top position HIGHER UP towards the top of canvas:
      // This prevents the floor indicator from sinking to the bottom edge behind furniture/sofas
      if (isFloor) {
        const shiftUp = Math.max(70, cHeight * 0.18);
        const maxYAllowed = topOffset + cHeight * 0.65; // Cap at 65% of room height from top
        screenPos.y = Math.min(screenPos.y - shiftUp, maxYAllowed);
        screenPos.y = Math.max(topOffset + cHeight * 0.45, screenPos.y);
      }

      return {
        ...s,
        screenPos,
      };
    });

    const separated = [];
    for (const item of baseItems) {
      let x = item.screenPos.x;
      let y = item.screenPos.y;
      let attempts = 0;

      while (attempts < 8) {
        let overlapFound = false;
        for (const placed of separated) {
          const dx = x - placed.screenPos.x;
          const dy = y - placed.screenPos.y;
          const dist = Math.sqrt((dx * dx) + (dy * dy));
          if (dist < minGap) {
            overlapFound = true;
            const dir = attempts % 2 === 0 ? -1 : 1;
            const shift = 20 + (attempts * 8);
            y = y + (dir * shift);
            break;
          }
        }
        if (!overlapFound) break;
        attempts += 1;
      }

      x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
      y = Math.max(bounds.minY, Math.min(bounds.maxY, y));
      separated.push({
        ...item,
        screenPos: { x, y },
      });
    }

    return separated;
  }, [surfaces, imageSize, canvasRect, canvasOffset]);

  if (!surfaces.length) return null;

  const topOffset = canvasOffset?.top || 0;
  const cHeight = canvasRect?.height || 1;

  return (
    <div style={styles.root}>
      <AnimatePresence>
        {items.map((s, idx) => {
          const isActive = selectedId === s.id;
          const isHovered = hoveredId === s.id;
          const raw = `${s?.id || ''} ${s?.label || ''} ${s?.type || ''}`.toLowerCase();
          const isFloor = raw.includes('floor') || raw.includes('ground');
          const isNearBottom = s.screenPos.y > (topOffset + cHeight * 0.55);
          const placeLabelAbove = isFloor || isNearBottom;

          return (
            <motion.div
              key={s.id}
              custom={idx}
              variants={indicatorVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              style={{
                ...styles.wrapper,
                left: `${s.screenPos.x}px`,
                top: `${s.screenPos.y}px`,
                flexDirection: placeLabelAbove ? 'column-reverse' : 'column',
              }}
              onHoverStart={() => handleHoverStart(s.id)}
              onHoverEnd={handleHoverEnd}
              onClick={() => handleClick(s.id)}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
            >
              {/* Label */}
              <motion.div
                style={{
                  ...styles.label,
                  ...(isActive ? styles.labelActive : {}),
                }}
              >
                {s.label}
              </motion.div>

              {/* Circular button */}
              <motion.div
                variants={pulseVariants}
                animate={isActive ? 'active' : 'idle'}
                style={{
                  ...styles.circle,
                  ...(isActive ? styles.circleActive : {}),
                  ...(isHovered && !isActive ? styles.circleHover : {}),
                }}
              >
                <PencilIcon />
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
});

export default SurfaceIndicator;
