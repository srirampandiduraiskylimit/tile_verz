/**
 * Production tile visualizer canvas — React component.
 * Uses imagePreloader + tileRenderEngine. Ref-based; no unnecessary state; single paint per update.
 * Canvas is sized to room resolution (4K+); CSS scales for layout. Buffer reuse to limit GC.
 */

import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import { loadImage } from '../../utils/imagePreloader';
import { renderMaskPipeline, setCanvasSize } from './tileRenderEngine';

/**
 * Bump when any URL-based asset finishes loading so we re-paint (refs don't trigger re-render).
 */
function useLoadVersion(roomImageUrl, maskImageUrl, tileTextureUrl) {
    const [version, setVersion] = useState(0);
    useEffect(() => {
        if (!roomImageUrl) return;
        loadImage(roomImageUrl).then(() => setVersion((v) => v + 1)).catch(() => { });
    }, [roomImageUrl]);
    useEffect(() => {
        if (!maskImageUrl) return;
        loadImage(maskImageUrl).then(() => setVersion((v) => v + 1)).catch(() => { });
    }, [maskImageUrl]);
    useEffect(() => {
        if (!tileTextureUrl) return;
        loadImage(tileTextureUrl).then(() => setVersion((v) => v + 1)).catch(() => { });
    }, [tileTextureUrl]);
    return version;
}

export function TileVisualizerCanvas({
    roomImageUrl,
    maskCanvas = null,
    maskImageUrl = null,
    tilePatternCanvas = null,
    tileTextureUrl = null,
    tileSizeMm = { width: 600, height: 600 },
    pixelsPerMm,
    multiplyBlend = true,
    className = '',
    style = {},
}) {
    const canvasRef = useRef(null);
    const roomImageRef = useRef(null);
    const maskImageRef = useRef(null);
    const tileImageRef = useRef(null);
    const bufferTileLayerRef = useRef(null);
    const bufferFinalRef = useRef(null);

    const loadVersion = useLoadVersion(roomImageUrl, maskImageUrl, tileTextureUrl);

    // Preload images; refs updated so pipeline has assets when version bumps
    useEffect(() => {
        if (!roomImageUrl) {
            roomImageRef.current = null;
            return;
        }
        let cancelled = false;
        loadImage(roomImageUrl)
            .then((img) => {
                if (!cancelled) roomImageRef.current = img;
            })
            .catch(() => {
                if (!cancelled) roomImageRef.current = null;
            });
        return () => { cancelled = true; };
    }, [roomImageUrl]);

    useEffect(() => {
        if (!maskImageUrl) {
            maskImageRef.current = null;
            return;
        }
        let cancelled = false;
        loadImage(maskImageUrl)
            .then((img) => {
                if (!cancelled) maskImageRef.current = img;
            })
            .catch(() => {
                if (!cancelled) maskImageRef.current = null;
            });
        return () => { cancelled = true; };
    }, [maskImageUrl]);

    useEffect(() => {
        if (!tileTextureUrl) {
            tileImageRef.current = null;
            return;
        }
        let cancelled = false;
        loadImage(tileTextureUrl)
            .then((img) => {
                if (!cancelled) tileImageRef.current = img;
            })
            .catch(() => {
                if (!cancelled) tileImageRef.current = null;
            });
        return () => { cancelled = true; };
    }, [tileTextureUrl]);

    // Single paint: run pipeline when room is ready. useLayoutEffect to avoid visible flash.
    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        const room = roomImageRef.current;
        if (!canvas || !room) return;

        const w = room.naturalWidth || room.width;
        const h = room.naturalHeight || room.height;
        if (!w || !h) return;

        setCanvasSize(canvas, w, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const maskSource = maskCanvas ?? maskImageRef.current;
        const tileSource = tilePatternCanvas ?? tileImageRef.current;

        const { bufferTileLayer, bufferFinal } = renderMaskPipeline(ctx, {
            roomImage: room,
            maskImage: maskSource,
            tileTexture: tileSource,
            tileSizeMm,
            pixelsPerMm,
            multiplyBlend,
            bufferTileLayer: bufferTileLayerRef.current,
            bufferFinal: bufferFinalRef.current,
        });
        bufferTileLayerRef.current = bufferTileLayer;
        bufferFinalRef.current = bufferFinal;
    }, [loadVersion, roomImageUrl, maskCanvas, tilePatternCanvas, tileTextureUrl, tileSizeMm, pixelsPerMm, multiplyBlend]);

    if (!roomImageUrl) return null;

    return (
        <canvas
            ref={canvasRef}
            className={className}
            style={{ display: 'block', maxWidth: '100%', height: 'auto', ...style }}
        />
    );
}

export default TileVisualizerCanvas;
