import { useState, useEffect } from "react";
import { loadPanoramaTexture, createFallbackCanvasTexture } from "../utils/panoramaLoader";

export function usePanoramaTexture(panoramaUrl) {
    const [texture, setTexture] = useState(null);
    const [maskTexture, setMaskTexture] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [resolvedUrl, setResolvedUrl] = useState(panoramaUrl);

    useEffect(() => {
        let isMounted = true;
        setIsLoading(true);
        setLoadError(false);

        loadPanoramaTexture(
            panoramaUrl,
            (loadedTex, actualUrl, loadedMaskTex) => {
                if (!isMounted) return;
                setTexture(loadedTex);
                setMaskTexture(loadedMaskTex || null);
                setResolvedUrl(actualUrl);
                setIsLoading(false);
                setLoadError(false);
            },
            (fallbackTex) => {
                if (!isMounted) return;
                setTexture(fallbackTex);
                setMaskTexture(null);
                setIsLoading(false);
                setLoadError(true);
            }
        );

        return () => {
            isMounted = false;
        };
    }, [panoramaUrl]);

    return {
        texture,
        maskTexture,
        isLoading,
        loadError,
        resolvedUrl,
    };
}
