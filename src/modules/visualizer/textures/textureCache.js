const textureCache = new Map();

export function getCachedTexture(key) {
  return textureCache.get(key) || null;
}

export function setCachedTexture(key, value) {
  textureCache.set(key, value);
}

export function clearTextureCache() {
  textureCache.clear();
}

