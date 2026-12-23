import React, { useEffect, useState } from "react";
import { loadOpenCV } from "../../utils/opencv";
import "./TileImageCropper.css";

export default function TileImageCropper({ initialFile = null, onApply, onCancel }) {
    const [cv, setCv] = useState(null);
    const [original, setOriginal] = useState(null);
    const [cropped, setCropped] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [imgDims, setImgDims] = useState({ width: 0, height: 0 });
    const [cropRect, setCropRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
    const [autoCropRect, setAutoCropRect] = useState(null);

    useEffect(() => {
        loadOpenCV()
            .then(setCv)
            .catch(() => setError("Unable to initialize OpenCV."));
    }, []);

    useEffect(() => {
        if (!initialFile) return;
        const url = URL.createObjectURL(initialFile);
        setOriginal(url);
        setCropped(null);
        setError("");
        return () => URL.revokeObjectURL(url);
    }, [initialFile]);

    const handleUpload = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const url = URL.createObjectURL(file);

        setOriginal(url);
        setCropped(null);
        setError("");
    };

    const renderCropFromRect = (imageEl, rect) => {
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, rect.width);
        canvas.height = Math.max(1, rect.height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(
            imageEl,
            rect.x,
            rect.y,
            rect.width,
            rect.height,
            0,
            0,
            rect.width,
            rect.height
        );
        return canvas.toDataURL("image/png");
    };

    const applyManualCrop = async (nextRect) => {
        if (!original || !nextRect.width || !nextRect.height) return;
        const image = new Image();
        image.src = original;
        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = reject;
        });
        const clamped = {
            x: Math.max(0, Math.min(nextRect.x, image.naturalWidth - 1)),
            y: Math.max(0, Math.min(nextRect.y, image.naturalHeight - 1)),
            width: Math.max(1, Math.min(nextRect.width, image.naturalWidth - Math.max(0, nextRect.x))),
            height: Math.max(1, Math.min(nextRect.height, image.naturalHeight - Math.max(0, nextRect.y))),
        };
        setCropRect(clamped);
        setCropped(renderCropFromRect(image, clamped));
    };

    const autoCrop = async () => {
        if (!original) return;

        setLoading(true);
        setError("");

        try {
            const image = new Image();
            image.src = original;

            await new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = reject;
            });

            const fullW = image.naturalWidth;
            const fullH = image.naturalHeight;
            setImgDims({ width: fullW, height: fullH });

            const canvas = document.createElement("canvas");
            canvas.width = fullW;
            canvas.height = fullH;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(image, 0, 0);
            const { data } = ctx.getImageData(0, 0, fullW, fullH);

            const samplePts = [
                [0, 0],
                [fullW - 1, 0],
                [0, fullH - 1],
                [fullW - 1, fullH - 1],
            ];
            let bgR = 0, bgG = 0, bgB = 0;
            for (const [sx, sy] of samplePts) {
                const idx = (sy * fullW + sx) * 4;
                bgR += data[idx];
                bgG += data[idx + 1];
                bgB += data[idx + 2];
            }
            bgR /= samplePts.length;
            bgG /= samplePts.length;
            bgB /= samplePts.length;

            const isForeground = (x, y) => {
                const idx = (y * fullW + x) * 4;
                if (data[idx + 3] < 20) return false;
                const dr = data[idx] - bgR;
                const dg = data[idx + 1] - bgG;
                const db = data[idx + 2] - bgB;
                return Math.sqrt(dr * dr + dg * dg + db * db) > 28;
            };

            const rowCounts = new Int32Array(fullH);
            const stepX = Math.max(1, Math.floor(fullW / 400));
            const sampledCols = Math.ceil(fullW / stepX);
            for (let y = 0; y < fullH; y++) {
                let cnt = 0;
                for (let x = 0; x < fullW; x += stepX) {
                    if (isForeground(x, y)) cnt++;
                }
                rowCounts[y] = cnt;
            }

            const minRowFg = Math.max(2, Math.floor(sampledCols * 0.12));
            let bestTop = 0, bestBottom = fullH - 1, bestRowSpan = 0;
            let curStart = -1;
            for (let y = 0; y < fullH; y++) {
                if (rowCounts[y] >= minRowFg) {
                    if (curStart === -1) curStart = y;
                } else if (curStart !== -1) {
                    if (y - curStart > bestRowSpan) {
                        bestRowSpan = y - curStart;
                        bestTop = curStart;
                        bestBottom = y - 1;
                    }
                    curStart = -1;
                }
            }
            if (curStart !== -1 && fullH - curStart > bestRowSpan) {
                bestRowSpan = fullH - curStart;
                bestTop = curStart;
                bestBottom = fullH - 1;
            }

            if (bestRowSpan < fullH * 0.05) {
                throw new Error("Tile boundary not detected automatically. Use manual crop below.");
            }

            const colCounts = new Int32Array(fullW);
            const stepY = Math.max(1, Math.floor(bestRowSpan / 400));
            const sampledRows = Math.ceil(bestRowSpan / stepY);
            for (let x = 0; x < fullW; x++) {
                let cnt = 0;
                for (let y = bestTop; y <= bestBottom; y += stepY) {
                    if (isForeground(x, y)) cnt++;
                }
                colCounts[x] = cnt;
            }

            const minColFg = Math.max(2, Math.floor(sampledRows * 0.35));
            let bestLeft = 0, bestRight = fullW - 1, bestColSpan = 0;
            curStart = -1;
            for (let x = 0; x < fullW; x++) {
                if (colCounts[x] >= minColFg) {
                    if (curStart === -1) curStart = x;
                } else if (curStart !== -1) {
                    if (x - curStart > bestColSpan) {
                        bestColSpan = x - curStart;
                        bestLeft = curStart;
                        bestRight = x - 1;
                    }
                    curStart = -1;
                }
            }
            if (curStart !== -1 && fullW - curStart > bestColSpan) {
                bestColSpan = fullW - curStart;
                bestLeft = curStart;
                bestRight = fullW - 1;
            }

            if (bestColSpan < fullW * 0.05) {
                throw new Error("Tile boundary not detected automatically. Use manual crop below.");
            }

            const inset = Math.max(
                0,
                Math.min(2, Math.floor(Math.min(bestColSpan, bestRowSpan) * 0.005))
            );

            const detectedRect = {
                x: bestLeft + inset,
                y: bestTop + inset,
                width: Math.max(1, bestColSpan - inset * 2),
                height: Math.max(1, bestRowSpan - inset * 2),
            };

            setAutoCropRect(detectedRect);
            setCropRect(detectedRect);
            setCropped(renderCropFromRect(image, detectedRect));
        } catch (err) {
            setError(err?.message || "Failed to detect tile boundaries.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (original && initialFile) {
            autoCrop();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [original]);

    return (
        <div className="tile-cropper">
            <h2>Tile Image Auto Crop</h2>

            <input
                type="file"
                accept="image/*"
                onChange={handleUpload}
            />

            {original && (
                <div className="preview-grid">
                    <div>
                        <h3>Original</h3>
                        <img src={original} alt="Original tile" />
                    </div>

                    {cropped && (
                        <div>
                            <h3>Cropped Preview</h3>
                            <img src={cropped} alt="Cropped tile" />
                        </div>
                    )}
                </div>
            )}

            {imgDims.width > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem", margin: "0.75rem 0", fontSize: "0.8rem" }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span>X ({cropRect.x}px)</span>
                        <input
                            type="number"
                            min={0}
                            max={Math.max(0, imgDims.width - 1)}
                            value={cropRect.x}
                            onChange={(e) => applyManualCrop({ ...cropRect, x: Number(e.target.value) })}
                        />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span>Y ({cropRect.y}px)</span>
                        <input
                            type="number"
                            min={0}
                            max={Math.max(0, imgDims.height - 1)}
                            value={cropRect.y}
                            onChange={(e) => applyManualCrop({ ...cropRect, y: Number(e.target.value) })}
                        />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span>Width ({cropRect.width}px)</span>
                        <input
                            type="number"
                            min={1}
                            max={imgDims.width}
                            value={cropRect.width}
                            onChange={(e) => applyManualCrop({ ...cropRect, width: Number(e.target.value) })}
                        />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span>Height ({cropRect.height}px)</span>
                        <input
                            type="number"
                            min={1}
                            max={imgDims.height}
                            value={cropRect.height}
                            onChange={(e) => applyManualCrop({ ...cropRect, height: Number(e.target.value) })}
                        />
                    </label>
                </div>
            )}

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                <button
                    type="button"
                    onClick={autoCrop}
                    disabled={!cv || !original || loading}
                >
                    {loading ? "Detecting..." : "Auto Crop Tile"}
                </button>

                {autoCropRect && (
                    <button
                        type="button"
                        onClick={() => applyManualCrop(autoCropRect)}
                        style={{ background: "#475569", color: "#fff" }}
                    >
                        Reset
                    </button>
                )}

                {cropped && onApply && (
                    <button
                        type="button"
                        onClick={async () => {
                            const res = await fetch(cropped);
                            const blob = await res.blob();
                            const baseName = (initialFile?.name || "tile").replace(/\.[^.]+$/, "");
                            const file = new File([blob], `${baseName}-cropped.png`, { type: "image/png" });
                            onApply(file);
                        }}
                        style={{ background: "#059669", color: "#fff" }}
                    >
                        Use Cropped Tile
                    </button>
                )}

                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        style={{ background: "#64748b", color: "#fff" }}
                    >
                        Cancel
                    </button>
                )}
            </div>

            {error && <p className="error">{error}</p>}

            {cropped && (
                <a href={cropped} download="tile-cropped.png">
                    Download Cropped Image
                </a>
            )}
        </div>
    );
}