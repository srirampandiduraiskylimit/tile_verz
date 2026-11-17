/**
 * RoomCanvasView — Commercial-grade 2D Room Tile Visualiser.
 *
 * Professional flow:
 *   1. User loads room (upload or pick)
 *   2. Engine identifies surfaces (PSD layers / polygon / auto-detect)
 *   3. Floating indicators appear ("Wall", "Floor")
 *   4. User clicks indicator → surface becomes editable
 *   5. Tile projected ONLY on that surface
 *   6. Shadows + lighting preserved
 *   7. Optional reflection toggle
 *
 * Surface selection drives tile application — no radio buttons.
 * Tiles are applied via imperative API on the engine ref.
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getRoomImageList, getRoomImageUrl, uploadRoomImage, deleteRoomImage, exportRoomDesign } from '../../services/api';
import DesignModal from '../../components/DesignModal';
import { ImagePlus, Upload, RotateCcw, Sparkles, Trash2, ChevronDown, Download, Layers } from 'lucide-react';
import { generateTilePattern, normalizeWallTileExtentsMm, parseTileSizeMm } from '../../utils/tileUtils';
import { isPsdFile, extractPsdLayersFromFile } from '../../utils/psdToImage';
import RoomCanvasEngine from './RoomCanvasEngine';
import SurfaceIndicator from './components/SurfaceIndicator';

// ── Default settings ────────────────────────────────────────────────────────

const INITIAL_SETTINGS = { layout: 'straight', groutSize: 0, groutColor: 'transparent' };

const TILE_OPTIONS = [
  { name: "Calacatta Marble", image: "/designs/marble_tile_premium.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Lux Walnut", image: "/designs/walnut_wood_tile_premium.png", size: "2\u00d74 ft", dimensions: { width: 2, height: 4 } },
  { name: "Grey Stone", image: "/designs/grey_tiles_13_diffuse.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Mediterranean", image: "/designs/patterned_tile_premium.png", size: "1\u00d71 ft", dimensions: { width: 1, height: 1 } },
  { name: "Quincy Brown", image: "/designs/QUINCY BROWN_F1.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Classic Beige", image: "/designs/tile1.png", size: "1.5\u00d71.5 ft", dimensions: { width: 1.5, height: 1.5 } },
  { name: "Modern Slate", image: "/designs/tiles11.png", size: "2\u00d71 ft", dimensions: { width: 2, height: 1 } },
  { name: "Ivory Polished", image: "/designs/88c9aeef8461616aa29f2fb8a80edb92.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Earth Mosaic", image: "/designs/13_1_1_r.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Kitchen Slate", image: "/designs/tile04light003.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Grey Texture", image: "/designs/6c88f6798415262450595a1be40363cb.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
  { name: "Sandy Granite", image: "/designs/5229950566_b9551d44e6_b.png", size: "2\u00d72 ft", dimensions: { width: 2, height: 2 } },
];

// ── Component ───────────────────────────────────────────────────────────────

const RoomCanvasView = () => {
  const { settings } = useApp();
  const isDark = (settings?.theme || 'dark') === 'dark';
  // ── Room management state ─────────────────────────────────────────────
  const [roomImages, setRoomImages] = useState([]);
  const [roomImageUrl, setRoomImageUrl] = useState(null);
  const [selectedFilename, setSelectedFilename] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [roomListOpen, setRoomListOpen] = useState(false);

  // ── PSD buffer for Mode 1 surface detection ───────────────────────────
  const [psdBuffer, setPsdBuffer] = useState(null);

  // ── Surface & selection state ─────────────────────────────────────────
  const [surfaces, setSurfaces] = useState([]);
  const [selectedSurfaceId, setSelectedSurfaceId] = useState(null);
  const [hoveredSurfaceId, setHoveredSurfaceId] = useState(null);

  // ── Tile state (per-surface) ──────────────────────────────────────────
  const [selectedTile, setSelectedTile] = useState(null);
  const [tileSettings, setTileSettings] = useState(INITIAL_SETTINGS);
  const [reflectionEnabled, setReflectionEnabled] = useState(true);

  // ── Design modal ──────────────────────────────────────────────────────
  const [designModalOpen, setDesignModalOpen] = useState(false);

  // ── Export state ──────────────────────────────────────────────────────
  const [savingExport, setSavingExport] = useState(false);
  const [exportUrl, setExportUrl] = useState(null);

  // ── Window & Sidebar Drawer state ──────────────────────────────────────
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isSmallScreen = windowWidth < 768;
  const isMobile = windowWidth < 480;

  // ── Canvas rect tracking for indicator positioning ────────────────────
  const [canvasRect, setCanvasRect] = useState({ width: 1, height: 1 });
  const [canvasOffset, setCanvasOffset] = useState({ left: 0, top: 0 });
  const [imageSize, setImageSize] = useState({ width: 1, height: 1 });

  // ── Refs ──────────────────────────────────────────────────────────────
  const engineRef = useRef(null);
  const roomListRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const patternRequestIdRef = useRef(0);

  // ── Close room list on outside click ──────────────────────────────────
  useEffect(() => {
    if (!roomListOpen) return;
    const close = (e) => {
      if (roomListRef.current && !roomListRef.current.contains(e.target)) setRoomListOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [roomListOpen]);

  // ── Load room images from backend ─────────────────────────────────────
  useEffect(() => {
    getRoomImageList()
      .then((list) => {
        const arr = Array.isArray(list) ? list : [];
        setRoomImages(arr.map((item) =>
          typeof item === 'string'
            ? { filename: item, url: getRoomImageUrl(item) }
            : { filename: item.filename || item.key || 'room', url: item.url || getRoomImageUrl(item), key: item.key }
        ));
      })
      .catch(() => setRoomImages([]))
      .finally(() => setLoading(false));
  }, []);

  // ── Track canvas element rect for indicator positioning ───────────────
  useEffect(() => {
    const measure = () => {
      const canvasEl = engineRef.current?.getCanvasElement?.();
      const container = canvasContainerRef.current;
      if (!canvasEl || !container) return;

      const cRect = canvasEl.getBoundingClientRect();
      const pRect = container.getBoundingClientRect();

      setCanvasRect({ width: cRect.width, height: cRect.height });
      setCanvasOffset({ left: cRect.left - pRect.left, top: cRect.top - pRect.top });

      const imgSize = engineRef.current?.getImageSize?.();
      if (imgSize?.width) setImageSize(imgSize);
    };

    // Measure periodically and on resize
    measure();
    const interval = setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', measure);
    };
  }, [roomImageUrl, surfaces]);

  // ── Handlers: room selection ──────────────────────────────────────────

  const handleSelectSample = useCallback((item) => {
    const filename = typeof item === 'string' ? item : item.filename;
    const url = typeof item === 'string' ? getRoomImageUrl(item) : (item.url || getRoomImageUrl(item));
    setSelectedFilename(filename);
    setRoomImageUrl(url);
    setPsdBuffer(null);
    setSelectedSurfaceId(null);
    setSurfaces([]);
    setSelectedTile(null);
    setExportUrl(null);
  }, []);

  const handleUpload = async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (isPsdFile(file)) {
        // Mode 1: Extract PSD layers for surface detection
        const result = await extractPsdLayersFromFile(file);
        if (result && result.compositeDataUrl) {
          const name = file.name.replace(/\.psd$/i, '') || 'Room';
          const newItem = { filename: name, url: result.compositeDataUrl, isUploadedPsd: true };
          setRoomImages((prev) => [newItem, ...prev]);
          setSelectedFilename(name);
          setRoomImageUrl(result.compositeDataUrl);
          // Pass PSD buffer to engine for smart layer detection
          const buffer = await file.arrayBuffer();
          setPsdBuffer(buffer);
        }
      } else {
        const fd = new FormData();
        fd.append('room', file);
        const data = await uploadRoomImage(fd);
        const url = data.url || getRoomImageUrl(data.filename);
        const newItem = { filename: data.filename, url, key: data.key };
        setRoomImages((prev) => [newItem, ...prev]);
        setSelectedFilename(data.filename);
        setRoomImageUrl(url);
        setPsdBuffer(null);
      }
      setSelectedSurfaceId(null);
      setSurfaces([]);
      setSelectedTile(null);
      setExportUrl(null);
    } catch (err) {
      console.warn('Upload failed:', err);
    } finally {
      setUploading(false);
    }
    e.target.value = '';
  };

  const handleDeleteRoom = useCallback(async (item, e) => {
    e?.stopPropagation?.();
    const key = typeof item === 'string' ? null : (item.key || item.filename);
    const filename = typeof item === 'string' ? item : item.filename;
    setDeletingId(filename);
    try {
      if (key && !item.isUploadedPsd) await deleteRoomImage(key);
      setRoomImages((prev) => prev.filter((i) => (typeof i === 'string' ? i : i.filename) !== filename));
      if (selectedFilename === filename) {
        const list = roomImages.filter((i) => (typeof i === 'string' ? i : i.filename) !== filename);
        const next = list[0];
        setSelectedFilename(next ? (typeof next === 'string' ? next : next.filename) : null);
        setRoomImageUrl(next ? (typeof next === 'string' ? getRoomImageUrl(next) : next.url) : null);
        setPsdBuffer(null);
      }
    } catch (err) { /* silent */ }
    finally { setDeletingId(null); }
  }, [roomImages, selectedFilename]);

  // ── Handlers: engine callbacks ────────────────────────────────────────

  const handleSurfacesReady = useCallback((detectedSurfaces) => {
    const normalized = (detectedSurfaces || []).map((surface) => {
      const raw = `${surface?.id || ''} ${surface?.label || ''} ${surface?.type || ''}`.toLowerCase();
      let type = 'wall';
      if (raw.includes('floor')) type = 'floor';
      else if (raw.includes('right')) type = 'rightWall';
      else if (raw.includes('left')) type = 'leftWall';
      else if (raw.includes('back')) type = 'backWall';
      else if (raw.includes('main')) type = 'mainWall';
      return {
        ...surface,
        type,
        label: surface?.label || (
          type === 'floor' ? 'Floor' :
            type === 'rightWall' ? 'Right Wall' :
              type === 'leftWall' ? 'Left Wall' :
                type === 'backWall' ? 'Back Wall' :
                  type === 'mainWall' ? 'Main Wall' : 'Wall'
        )
      };
    });
    setSurfaces(normalized);
    // Do NOT auto-select — let user explicitly click an indicator
    setSelectedSurfaceId(null);
  }, []);

  const handleEngineError = useCallback((err) => {
    console.warn('Engine error:', err);
  }, []);

  // ── Handlers: tile application (must be defined before indicator click) ─

  const applyTileToEngine = useCallback(async (designs, settings, surfaceId) => {
    const requestId = ++patternRequestIdRef.current;
    const res = await generateTilePattern(designs, settings);
    if (requestId !== patternRequestIdRef.current) return;
    if (res?.canvas && engineRef.current) {
      const primary = designs?.[0];
      const parsedSize = primary ? parseTileSizeMm(primary) : null;
      const wallExtentsPrimary = primary ? normalizeWallTileExtentsMm(primary) : null;
      const tileSizeMm = parsedSize
        ? { width: parsedSize.width, height: parsedSize.height }
        : wallExtentsPrimary
          ? { width: wallExtentsPrimary.widthMm, height: wallExtentsPrimary.heightMm }
          : { width: 600, height: 600 };
      const cacheKey = `${designs.map((d) => d.name || d.id || 'tile').join('-')}-${settings.layout}-${settings.groutSize}-${surfaceId}-horiz`;
      engineRef.current.applyTile(res.canvas, surfaceId, cacheKey, {
        tileSizeMm,
        layout: settings.layout || 'straight',
        rotationDeg: settings.rotationDeg || 0,
        rowCount: settings.rowCount != null && settings.rowCount >= 1 ? settings.rowCount : undefined,
        columnCount: settings.columnCount != null && settings.columnCount >= 1 ? settings.columnCount : undefined,
        groutSize: settings.groutSize,
        groutColor: settings.groutColor,
      });
    }
  }, [surfaces]);

  // ── Handlers: surface selection (via indicators) ──────────────────────

  const handleIndicatorClick = useCallback((surfaceId) => {
    if (!surfaceId) return;
    setSelectedSurfaceId(surfaceId);
    engineRef.current?.selectSurface(surfaceId);

    // If user has a tile selected, apply tile to selected surface
    if (selectedTile) {
      applyTileToEngine([selectedTile], tileSettings, surfaceId);
    }
  }, [selectedTile, tileSettings, applyTileToEngine]);

  const handleIndicatorHover = useCallback((surfaceId) => {
    setHoveredSurfaceId(surfaceId);
    engineRef.current?.hoverSurface(surfaceId);
  }, []);

  const handleSelectTile = useCallback((tile) => {
    if (!tile) return;
    setSelectedTile(tile);

    // If no surface is selected yet, auto-select the first available surface
    let targetSurface = selectedSurfaceId;
    if (!targetSurface && surfaces.length > 0) {
      targetSurface = surfaces[0].id;
      setSelectedSurfaceId(targetSurface);
      engineRef.current?.selectSurface(targetSurface);
    }

    if (targetSurface) {
      applyTileToEngine([tile], tileSettings, targetSurface);
    }
  }, [selectedSurfaceId, surfaces, tileSettings, applyTileToEngine]);

  const handleApplyDesign = useCallback((designs, settings) => {
    setTileSettings(settings);
    if (designs.length) setSelectedTile(designs[0]);

    let targetSurface = selectedSurfaceId;
    if (!targetSurface && surfaces.length > 0) {
      targetSurface = surfaces[0].id;
      setSelectedSurfaceId(targetSurface);
      engineRef.current?.selectSurface(targetSurface);
    }

    if (targetSurface && designs.length) {
      applyTileToEngine(designs, settings, targetSurface);
    }
  }, [selectedSurfaceId, surfaces, applyTileToEngine]);

  // ── Handlers: reflection toggle ───────────────────────────────────────

  const handleToggleReflection = useCallback(() => {
    setReflectionEnabled((prev) => {
      const next = !prev;
      engineRef.current?.toggleReflection(next);
      return next;
    });
  }, []);

  // ── Handlers: export ──────────────────────────────────────────────────

  const handleSaveToCloud = async () => {
    const dataURL = engineRef.current?.getDataURL?.('image/png');
    if (!dataURL) return;
    setSavingExport(true);
    setExportUrl(null);
    try {
      const { url } = await exportRoomDesign({ image: dataURL });
      setExportUrl(url);
    } catch (err) { /* silent */ }
    finally { setSavingExport(false); }
  };

  const handleDownloadPNG = useCallback(async () => {
    try {
      await engineRef.current?.downloadPNG('room-design.png');
    } catch (err) {
      console.warn('Download failed:', err);
    }
  }, []);

  // ── Handlers: reset ───────────────────────────────────────────────────

  const handleReset = useCallback(() => {
    setSelectedTile(null);
    setSelectedSurfaceId(null);
    setExportUrl(null);
    setReflectionEnabled(false);
    // Full engine reset: clear all tiles, deselect, disable reflection
    engineRef.current?.reset();
  }, []);

  // ── Derived state ─────────────────────────────────────────────────────

  const displayImageUrl = roomImageUrl || null;
  const allRoomOptions = roomImages;
  const ROOM_LIST_SCROLL_THRESHOLD = 5;

  const selectedSurfaceLabel = useMemo(() => {
    const s = surfaces.find((s) => s.id === selectedSurfaceId);
    return s?.label || null;
  }, [surfaces, selectedSurfaceId]);

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', background: isDark ? '#090d16' : '#f8fafc', overflow: 'hidden' }}>

      {/* ═══ HEADER ═══ */}
      <div style={{
        padding: '10px 20px',
        background: isDark ? '#111827' : '#fff',
        borderBottom: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0, flex: '1 1 300px' }}>
          <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: isDark ? '#f8fafc' : '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <Sparkles size={18} color="#000F45" /> Room Visualizer
          </h2>

          {/* Room selector */}
          {allRoomOptions.length > ROOM_LIST_SCROLL_THRESHOLD ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div ref={roomListRef} style={{ position: 'relative' }}>
                <button type="button"
                  onClick={(e) => { e.stopPropagation(); setRoomListOpen((o) => !o); }}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: isDark ? '1px solid #334155' : '1px solid #e2e8f0', background: isDark ? '#1e293b' : '#fff', color: isDark ? '#f8fafc' : '#0f172a', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  Select room ({allRoomOptions.length}) <ChevronDown size={14} style={{ transform: roomListOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </button>
                {roomListOpen && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: '4px', maxHeight: '280px', overflowY: 'auto', background: isDark ? '#1e293b' : '#fff', border: isDark ? '1px solid #334155' : '1px solid #e2e8f0', borderRadius: '8px', boxShadow: isDark ? '0 10px 25px rgba(0,0,0,0.5)' : '0 10px 25px rgba(0,0,0,0.1)', zIndex: 100, padding: '8px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '8px', minWidth: '320px' }}>
                    {allRoomOptions.map((item) => {
                      const f = typeof item === 'string' ? item : item.filename;
                      const label = (f && f.length > 18 ? f.slice(0, 16) + '\u2026' : f) || 'Room';
                      const isSelected = selectedFilename === f;
                      const isDeleting = deletingId === f;
                      return (
                        <div key={f} style={{ position: 'relative', borderRadius: '8px', border: isSelected ? '2px solid #000F45' : (isDark ? '1px solid #334155' : '1px solid #e2e8f0'), overflow: 'hidden', background: isSelected ? (isDark ? 'rgba(0, 15, 69, 0.2)' : '#e0e7ff') : (isDark ? '#0f172a' : '#f8fafc') }}>
                          <button type="button" onClick={() => { handleSelectSample(item); setRoomListOpen(false); }} disabled={isDeleting} style={{ width: '100%', padding: '8px', textAlign: 'left', fontSize: '11px', fontWeight: '600', cursor: isDeleting ? 'wait' : 'pointer', border: 'none', background: 'none', color: isSelected ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#f8fafc' : '#0f172a') }}>{isDeleting ? '\u2026' : label}</button>
                          <button type="button" aria-label="Delete" onClick={(ev) => handleDeleteRoom(item, ev)} disabled={isDeleting} style={{ position: 'absolute', top: '4px', right: '4px', padding: '2px', background: 'rgba(0,0,0,0.5)', color: '#fff', border: 'none', borderRadius: '4px', cursor: isDeleting ? 'wait' : 'pointer' }}><Trash2 size={12} /></button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <label style={{ padding: '6px 12px', background: '#000F45', color: '#fff', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: uploading ? 'wait' : 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '6px', opacity: uploading ? 0.8 : 1 }}>
                <Upload size={12} /> {uploading ? 'Uploading\u2026' : 'Upload Room'}
                <input type="file" accept="image/*,.psd" onChange={handleUpload} style={{ display: 'none' }} disabled={uploading} />
              </label>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'hidden', paddingBottom: '4px', minWidth: 0, maxWidth: '100%', WebkitOverflowScrolling: 'touch', alignItems: 'center' }}>
              {roomImages.map((item) => {
                const f = typeof item === 'string' ? item : item.filename;
                const isSelected = selectedFilename === f;
                const isDeleting = deletingId === f;
                return (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                    <button type="button" onClick={() => handleSelectSample(item)} disabled={isDeleting}
                      style={{ padding: '6px 12px', borderRadius: '6px', cursor: isDeleting ? 'wait' : 'pointer', fontSize: '12px', fontWeight: '600', border: isSelected ? '2px solid #000F45' : (isDark ? '1px solid #334155' : '1px solid #e2e8f0'), background: isSelected ? (isDark ? 'rgba(0, 15, 69, 0.2)' : '#e0e7ff') : (isDark ? '#1e293b' : '#fff'), color: isSelected ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#f8fafc' : '#0f172a'), transition: 'all 0.15s' }}>
                      {f && f.length > 20 ? f.slice(0, 12) + '\u2026' : f || 'Room'}
                    </button>
                    <button type="button" aria-label="Delete room" onClick={(e) => handleDeleteRoom(item, e)} disabled={isDeleting}
                      style={{ padding: '4px', color: isDark ? '#94a3b8' : '#64748b', border: 'none', background: 'none', cursor: isDeleting ? 'wait' : 'pointer', borderRadius: '4px' }}><Trash2 size={14} /></button>
                  </div>
                );
              })}
              <label style={{ padding: '6px 12px', background: '#000F45', color: '#fff', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: uploading ? 'wait' : 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: uploading ? 0.8 : 1 }}>
                <Upload size={12} /> {uploading ? 'Uploading\u2026' : 'Upload Room'}
                <input type="file" accept="image/*,.psd" onChange={handleUpload} style={{ display: 'none' }} disabled={uploading} />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* ═══ MAIN CONTENT ═══ */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>

        {/* Backdrop overlay on small screens */}
        {isSmallScreen && sidebarOpen && (
          <div
            role="presentation"
            onClick={() => setSidebarOpen(false)}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.45)',
              backdropFilter: 'blur(2px)',
              WebkitBackdropFilter: 'blur(2px)',
              zIndex: 30,
            }}
          />
        )}

        {/* ── Sidebar: tile picker ── */}
        <div style={{
          position: isSmallScreen ? 'absolute' : 'relative',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: isSmallScreen ? 35 : 1,
          width: sidebarOpen ? (isMobile ? '100%' : '260px') : 0,
          minWidth: sidebarOpen ? (isSmallScreen ? 0 : '260px') : 0,
          borderRight: sidebarOpen ? (isDark ? '1px solid #1e293b' : '1px solid #e2e8f0') : 'none',
          background: isDark ? '#111827' : '#fff',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          minHeight: 0,
          boxShadow: isSmallScreen && sidebarOpen ? '4px 0 20px rgba(0,0,0,0.15)' : 'none',
          overflow: 'hidden',
          transition: 'all 0.2s ease',
        }}>
          {/* Active surface indicator */}
          {selectedSurfaceLabel && (
            <div style={{
              padding: '8px 16px',
              background: isDark ? 'rgba(220, 38, 38, 0.2)' : '#fef2f2',
              borderBottom: isDark ? '1px solid #b91c1c' : '1px solid #fecaca',
              fontSize: '11px',
              fontWeight: '800',
              color: isDark ? '#38bdf8' : '#000F45',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              flexShrink: 0,
            }}>
              Editing: {selectedSurfaceLabel}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px 4px', flexShrink: 0 }}>
            <p style={{ fontSize: '11px', fontWeight: '800', color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase', margin: 0 }}>
              Pick a design
            </p>
            {isSmallScreen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                style={{
                  border: 'none',
                  background: isDark ? '#1e293b' : '#f1f5f9',
                  color: isDark ? '#94a3b8' : '#475569',
                  borderRadius: '6px',
                  padding: '2px 6px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: '700',
                }}
              >
                ✕
              </button>
            )}
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '8px 16px 16px', WebkitOverflowScrolling: 'touch' }}>
            {TILE_OPTIONS.map((t) => {
              const isSelected = selectedTile?.name === t.name;
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => {
                    handleSelectTile(t);
                    if (isSmallScreen) setSidebarOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    gap: '10px',
                    padding: '8px',
                    marginBottom: '8px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    border: isSelected ? '2px solid #000F45' : (isDark ? '1px solid #1e293b' : '1px solid #e2e8f0'),
                    background: isSelected ? (isDark ? 'rgba(0, 15, 69, 0.2)' : '#e0e7ff') : (isDark ? '#1e293b' : '#fff'),
                    width: '100%',
                    textAlign: 'left',
                    transition: 'all 0.15s',
                  }}
                >
                  <img src={t.image} alt="" style={{ width: '50px', height: '50px', borderRadius: '4px', objectFit: 'cover', pointerEvents: 'none' }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: isSelected ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#f8fafc' : '#0f172a') }}>{t.name}</div>
                    <div style={{ fontSize: '10px', color: isDark ? '#94a3b8' : '#64748b' }}>{t.size}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Main canvas area ── */}
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {displayImageUrl ? (
            <>
              {/* Canvas container with indicator overlay */}
              <div
                ref={canvasContainerRef}
                style={{
                  flex: 1,
                  minHeight: 0,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: '20px',
                }}
              >
                <RoomCanvasEngine
                  ref={engineRef}
                  key={displayImageUrl}
                  roomImageUrl={displayImageUrl}
                  psdBuffer={psdBuffer}
                  onSurfacesReady={handleSurfacesReady}
                  onSurfaceClick={handleIndicatorClick}
                  onError={handleEngineError}
                />

                {/* Floating surface indicators */}
                {surfaces.length > 0 && (
                  <SurfaceIndicator
                    surfaces={surfaces}
                    selectedId={selectedSurfaceId}
                    hoveredId={hoveredSurfaceId}
                    imageSize={imageSize}
                    canvasRect={canvasRect}
                    canvasOffset={canvasOffset}
                    onHover={handleIndicatorHover}
                    onClick={handleIndicatorClick}
                  />
                )}

                {/* FAB toggle on small screens */}
                {isSmallScreen && !sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    style={{
                      position: 'absolute',
                      bottom: '16px',
                      left: '16px',
                      zIndex: 25,
                      padding: '8px 14px',
                      background: '#000F45',
                      color: '#fff',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                      cursor: 'pointer',
                    }}
                  >
                    Designs
                  </button>
                )}
              </div>

              {/* ── Bottom action bar ── */}
              <div style={{
                flexShrink: 0,
                minHeight: '48px',
                padding: '10px 16px',
                background: isDark ? '#111827' : '#f1f5f9',
                borderTop: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                alignItems: 'center',
              }}>
                {/* Selected surface label + instructions */}
                <span style={{ fontSize: '12px', fontWeight: '800', color: isDark ? '#f8fafc' : '#1e293b' }}>
                  {selectedSurfaceLabel
                    ? `Editing ${selectedSurfaceLabel}${selectedTile ? ` \u2014 ${selectedTile.name}` : ' \u2014 Pick a tile from the sidebar'}`
                    : surfaces.length > 0
                      ? 'Click a surface indicator (Wall / Floor) to start editing'
                      : 'Loading surfaces\u2026'
                  }
                </span>

                <div style={{ flex: 1 }} />

                {/* Pattern settings */}
                <button
                  onClick={() => setDesignModalOpen(true)}
                  style={{
                    padding: '6px 14px',
                    background: isDark ? '#1e293b' : '#fff',
                    border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                    borderRadius: '15px',
                    fontWeight: '700',
                    fontSize: '11px',
                    cursor: 'pointer',
                    color: isDark ? '#f8fafc' : '#475569',
                    transition: 'all 0.15s',
                  }}
                >
                  Set Pattern
                </button>

                {/* Reflection toggle */}
                <button
                  onClick={handleToggleReflection}
                  style={{
                    padding: '6px 14px',
                    background: reflectionEnabled ? '#000F45' : (isDark ? '#1e293b' : '#fff'),
                    color: reflectionEnabled ? '#fff' : (isDark ? '#f8fafc' : '#475569'),
                    border: reflectionEnabled ? '1px solid #000F45' : (isDark ? '1px solid #334155' : '1px solid #e2e8f0'),
                    borderRadius: '15px',
                    fontWeight: '700',
                    fontSize: '11px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.2s',
                  }}
                >
                  <Layers size={12} />
                  {reflectionEnabled ? 'Reflection ON' : 'Reflection'}
                </button>

                {/* Download */}
                <button
                  onClick={handleDownloadPNG}
                  style={{
                    padding: '6px 14px',
                    background: isDark ? '#1e293b' : '#fff',
                    border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                    borderRadius: '15px',
                    fontWeight: '700',
                    fontSize: '11px',
                    cursor: 'pointer',
                    color: isDark ? '#f8fafc' : '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Download size={12} /> PNG
                </button>

                {/* Save to cloud */}
                <button
                  onClick={handleSaveToCloud}
                  disabled={savingExport}
                  style={{
                    padding: '6px 14px',
                    background: savingExport ? '#e2e8f0' : '#0f172a',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '15px',
                    fontWeight: '700',
                    fontSize: '11px',
                    cursor: savingExport ? 'not-allowed' : 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  {savingExport ? 'Saving\u2026' : 'Save to cloud'}
                </button>
                {exportUrl && (
                  <a href={exportUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: '#000F45', fontWeight: '700' }}>
                    Open saved
                  </a>
                )}

                {/* Reset */}
                <button onClick={handleReset} title="Reset all tiles"
                  style={{ color: '#94a3b8', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', padding: '4px' }}>
                  <RotateCcw size={14} />
                </button>
              </div>
            </>
          ) : (
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              background: '#e2e8f0',
              color: '#64748b',
            }}>
              <ImagePlus size={48} style={{ opacity: 0.3, marginBottom: '12px' }} />
              <p style={{ fontSize: '15px', fontWeight: '600' }}>Select or upload a room image to start</p>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                Supports PSD files with named layers for automatic surface detection
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ═══ DESIGN MODAL ═══ */}
      <DesignModal
        open={designModalOpen}
        meshType={selectedSurfaceId || 'floor'}
        onClose={() => setDesignModalOpen(false)}
        onApply={handleApplyDesign}
        persistedDesigns={selectedTile ? [selectedTile] : []}
        persistedSettings={tileSettings}
      />
    </div>
  );
};

export default RoomCanvasView;
