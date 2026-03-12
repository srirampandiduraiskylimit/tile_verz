export const DEFAULT_SURFACE_TYPES = ['floor', 'mainWall', 'rightWall', 'leftWall', 'backWall', 'wall'];

function normalizePolygon(polygon) {
  if (!Array.isArray(polygon)) return null;
  const pts = polygon
    .map((p) => (Array.isArray(p) ? { x: Number(p[0]), y: Number(p[1]) } : { x: Number(p.x), y: Number(p.y) }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  return pts.length >= 3 ? pts : null;
}

function toSurfaceLabel(id) {
  if (id === 'mainWall') return 'Main Wall';
  if (id === 'rightWall') return 'Right Wall';
  if (id === 'leftWall') return 'Left Wall';
  if (id === 'backWall') return 'Back Wall';
  if (id === 'floor') return 'Floor';
  if (id === 'wall') return 'Wall';
  return id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function loadRoomConfig(input) {
  let raw = input;
  if (typeof input === 'string') {
    const res = await fetch(input);
    if (!res.ok) throw new Error(`Failed to load room config: ${input}`);
    raw = await res.json();
  }
  if (!raw || typeof raw !== 'object') throw new Error('Invalid room config');

  const surfacesRaw = raw.surfaces || {};
  const surfaces = [];
  for (const id of Object.keys(surfacesRaw)) {
    const s = surfacesRaw[id] || {};
    surfaces.push({
      id,
      type: id,
      label: s.label || toSurfaceLabel(id),
      mask: s.mask || s.maskUrl || null,
      polygon: normalizePolygon(s.polygon),
      tileSizeMm: s.tileSizeMm || { width: 600, height: 600 },
    });
  }

  // Ensure common commercial surface slots exist when provided by flat keys.
  for (const type of DEFAULT_SURFACE_TYPES) {
    if (raw[type] && !surfaces.find((s) => s.id === type)) {
      surfaces.push({
        id: type,
        type,
        label: toSurfaceLabel(type),
        mask: raw[type].mask || raw[type].maskUrl || null,
        polygon: normalizePolygon(raw[type].polygon),
        tileSizeMm: raw[type].tileSizeMm || { width: 600, height: 600 },
      });
    }
  }

  return {
    background: raw.background || raw.backgroundUrl || null,
    surfaces,
  };
}

