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
  },
  label: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#fff',
    background: 'rgba(15, 23, 42, 0.80)',
    padding: '3px 10px',
    borderRadius: '12px',
    letterSpacing: '0.3px',
    whiteSpace: 'nowrap',
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
    backdropFilter: 'blur(4px)',
    lineHeight: '16px',
  },
  labelActive: {
    background: 'rgba(220, 38, 38, 0.90)',
  },
  circle: {
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    border: '2.5px solid #fff',
    background: 'rgba(15, 23, 42, 0.65)',
    boxShadow: '0 2px 12px rgba(0,0,0,0.30), 0 0 0 1px rgba(255,255,255,0.10)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(4px)',
    transition: 'background 0.2s, border-color 0.2s',
  },
  circleActive: {
    background: 'rgba(220, 38, 38, 0.85)',
    borderColor: '#fff',
    boxShadow: '0 2px 16px rgba(220,38,38,0.45), 0 0 0 1px rgba(255,255,255,0.20)',
  },
  circleHover: {
    background: 'rgba(59, 130, 246, 0.70)',
    borderColor: '#fff',
  },
  // Pencil / edit icon (SVG inline)
  icon: {
    width: '12px',
    height: '12px',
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
    const baseItems = surfaces.map((s) => ({
      ...s,
      screenPos: imageToScreen(s.centroid, imageSize, canvasRect, canvasOffset),
    }));

    // Prevent overlapping indicators (common on step/riser masks).
    const minGap = 54; // px
    const bounds = {
      minX: 22,
      minY: 34,
      maxX: Math.max(22, canvasRect.width - 22),
      maxY: Math.max(34, canvasRect.height - 22),
    };

    const separated = [];
    for (const item of baseItems) {
      let x = item.screenPos.x;
      let y = item.screenPos.y;
      let attempts = 0;

      // If this item is too close to an existing indicator, nudge downward/upward.
      while (attempts < 8) {
        let overlapFound = false;
        for (const placed of separated) {
          const dx = x - placed.screenPos.x;
          const dy = y - placed.screenPos.y;
          const dist = Math.sqrt((dx * dx) + (dy * dy));
          if (dist < minGap) {
            overlapFound = true;
            const dir = attempts % 2 === 0 ? 1 : -1;
            const shift = 18 + (attempts * 8);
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

  return (
    <div style={styles.root}>
      <AnimatePresence>
        {items.map((s, idx) => {
          const isActive = selectedId === s.id;
          const isHovered = hoveredId === s.id;
          const raw = `${s?.id || ''} ${s?.label || ''} ${s?.type || ''}`.toLowerCase();
          const placeLabelBottom = raw.includes('step');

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
                flexDirection: placeLabelBottom ? 'column-reverse' : 'column',
                marginTop: placeLabelBottom ? '25px' : 0,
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
                layout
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
