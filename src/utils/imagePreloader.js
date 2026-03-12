/**
 * Production image preloader for tile visualizer.
 * - Promise-based loading with crossOrigin to prevent canvas tainting.
 * - Single and batch APIs; rejects on error with cleanup.
 * - Used before any canvas drawImage to ensure assets are ready and same-origin safe.
 */

const DEFAULT_CROSS_ORIGIN = 'anonymous';

/**
 * Load a single image. Sets crossOrigin before src to avoid tainting.
 * @param {string} url - Image URL (must be CORS-served for crossOrigin to work)
 * @param {string} [crossOrigin='anonymous'] - crossOrigin attribute
 * @returns {Promise<HTMLImageElement>}
 */
export function loadImage(url, crossOrigin = DEFAULT_CROSS_ORIGIN) {
    return new Promise((resolve, reject) => {
        if (!url) {
            reject(new Error('loadImage: url is required'));
            return;
        }
        const img = new Image();
        img.crossOrigin = crossOrigin;
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
        // Set crossOrigin before src so the request is sent with CORS
        img.src = url;
    });
}

/**
 * Load multiple images in parallel. Fails fast on first error.
 * @param {Array<{ url: string, crossOrigin?: string }>} specs - List of { url, crossOrigin? }
 * @returns {Promise<HTMLImageElement[]>}
 */
export function loadImages(specs) {
    return Promise.all(
        (specs || []).map((s) => loadImage(s.url, s.crossOrigin ?? DEFAULT_CROSS_ORIGIN))
    );
}

/**
 * Load the three assets required by the mask pipeline: room, mask, tile texture.
 * Any asset URL can be null/undefined; that slot will be null in the result.
 * @param {{ roomUrl?: string | null, maskUrl?: string | null, tileUrl?: string | null }} urls
 * @returns {Promise<{ room: HTMLImageElement | null, mask: HTMLImageElement | null, tile: HTMLImageElement | null }>}
 */
export function loadPipelineAssets(urls) {
    const { roomUrl, maskUrl, tileUrl } = urls || {};
    const tasks = [];
    const keys = [];
    if (roomUrl) {
        tasks.push(loadImage(roomUrl));
        keys.push('room');
    }
    if (maskUrl) {
        tasks.push(loadImage(maskUrl));
        keys.push('mask');
    }
    if (tileUrl) {
        tasks.push(loadImage(tileUrl));
        keys.push('tile');
    }
    return Promise.all(tasks).then((images) => {
        const out = { room: null, mask: null, tile: null };
        keys.forEach((key, i) => { out[key] = images[i]; });
        return out;
    });
}
