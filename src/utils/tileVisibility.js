/**
 * Super-admin uploads can target everyone ("default") or specific admin/user accounts ("particular").
 * Backend should persist visibilityMode + assignedUserIds and filter list responses; this module
 * also filters on the client so the visualizer stays correct if the API returns a broad list.
 */

function normalizeId(v) {
  if (v == null) return '';
  if (typeof v === 'object' && (v._id != null || v.id != null)) {
    return String(v._id ?? v.id);
  }
  return String(v);
}

function normalizeAssignedIds(tile) {
  const raw = tile?.assignedUserIds ?? tile?.assigned_user_ids ?? tile?.visibleToUserIds ?? [];
  const arr = Array.isArray(raw) ? raw : [];
  return arr.map(normalizeId).filter(Boolean);
}

function inferVisibilityModeFromKey(tile) {
  const key = String(tile?.key || tile?.s3Key || tile?.path || '');
  if (!key) return null;
  // Current backend folder shown in your example: tiles-default/...
  if (key.startsWith('tiles-default/')) return 'default';
  // Possible future folders (safe fallback):
  if (key.startsWith('tiles-particular/')) return 'particular';
  if (key.startsWith('tiles-user/')) return 'particular';
  return null;
}

/**
 * @param {object} tile — raw API tile
 * @param {object|null} authUser — { _id, id, role }
 */
export function isVisualizerTileVisibleToUser(tile, authUser) {
  const modeRaw = tile?.visibilityMode ?? tile?.visibility_mode ?? null;
  const mode = modeRaw || inferVisibilityModeFromKey(tile) || 'default';
  const ids = normalizeAssignedIds(tile);

  const role = authUser?.role;
  if (role === 'superAdmin') return true;

  const isParticular = mode === 'particular' || mode === 'restricted';
  if (!isParticular) return true;

  const uid = normalizeId(authUser?._id ?? authUser?.id);
  if (!uid) return false;

  // If backend sends assignedUserIds, prefer that.
  if (ids.length) return ids.includes(uid);

  // Fallback when assignedUserIds is missing from API response.
  // If backend sets ownerUserId for user-scoped tiles, allow only the owner.
  const ownerId = normalizeId(tile?.ownerUserId ?? tile?.owner_user_id ?? tile?.uploadedById);
  if (ownerId) return ownerId === uid;

  // If a tile is marked particular but has no IDs, hide it for safety.
  return false;
}

export function filterVisualizerTilesForUser(tiles, authUser) {
  if (!Array.isArray(tiles)) return [];
  if (authUser?.role === 'superAdmin') return tiles;
  return tiles.filter((t) => isVisualizerTileVisibleToUser(t, authUser));
}
