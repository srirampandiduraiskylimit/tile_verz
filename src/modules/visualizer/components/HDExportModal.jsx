import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Download,
  Sparkles,
  Layers,
  CheckCircle2,
  FileImage,
  Sliders,
  ShieldCheck,
  Loader2,
  Maximize2,
  HardDrive,
  Info,
} from 'lucide-react';
import { toastSuccess, toastError } from '../../../utils/toast';

const PRESETS = [
  {
    id: '4k',
    label: 'Ultra HD 4K',
    tag: '4K UHD',
    badge: 'Best Quality',
    badgeColor: '#ec4899',
    badgeBg: 'rgba(236, 72, 153, 0.15)',
    longSide: 3840,
    desc: 'Maximum sharpness for client presentations, 4K displays & print catalogs.',
    estSizePng: '~5.5 MB',
    estSizeJpg: '~1.4 MB',
  },
  {
    id: '2k',
    label: '2K Quad HD',
    tag: '1440p 2K',
    badge: 'Recommended',
    badgeColor: '#f97316',
    badgeBg: 'rgba(249, 115, 22, 0.15)',
    longSide: 2560,
    desc: 'Retina-grade clarity. Excellent for tablets, iPad showcases & websites.',
    estSizePng: '~2.8 MB',
    estSizeJpg: '~850 KB',
  },
  {
    id: '1080p',
    label: 'Full HD',
    tag: '1080p HD',
    badge: 'Fast Share',
    badgeColor: '#3b82f6',
    badgeBg: 'rgba(59, 130, 246, 0.15)',
    longSide: 1920,
    desc: 'Compact file size. Perfect for WhatsApp, instant messaging, and emails.',
    estSizePng: '~1.5 MB',
    estSizeJpg: '~480 KB',
  },
  {
    id: 'native',
    label: 'Native Room 1:1',
    tag: '1:1 Original',
    badge: 'Unscaled',
    badgeColor: '#10b981',
    badgeBg: 'rgba(16, 185, 129, 0.15)',
    longSide: null,
    desc: 'Exact 1:1 pixel match of the room photograph with lossless rendering.',
    estSizePng: '~2.0 MB',
    estSizeJpg: '~650 KB',
  },
];

const FORMATS = [
  { id: 'image/png', label: 'PNG', sub: 'Lossless Crystal', ext: 'png' },
  { id: 'image/jpeg', label: 'JPEG (95%)', sub: 'High Quality & Compact', ext: 'jpg' },
  { id: 'image/webp', label: 'WebP', sub: 'Modern Web HD', ext: 'webp' },
];

export default function HDExportModal({
  open,
  onClose,
  engineRef,
  roomInfo,
  tileInfo,
  surfaceLabel,
}) {
  const [selectedPreset, setSelectedPreset] = useState('4k');
  const [format, setFormat] = useState('image/png');
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [progressStatus, setProgressStatus] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [nativeDims, setNativeDims] = useState({ width: 1920, height: 1080 });

  // Update native dimensions from engine whenever opened
  useEffect(() => {
    if (!open) return;
    try {
      const dims = engineRef?.current?.getDimensions?.();
      if (dims && dims.width > 0 && dims.height > 0) {
        setNativeDims(dims);
      }
    } catch (_) {}
    setIsExporting(false);
    setProgressStatus('');
    setProgressPct(0);
  }, [open, engineRef]);

  // Compute calculated dimensions for selected preset
  const calculatedDims = useMemo(() => {
    const baseW = nativeDims.width || 1920;
    const baseH = nativeDims.height || 1080;
    const maxSide = Math.max(baseW, baseH);
    const preset = PRESETS.find((p) => p.id === selectedPreset) || PRESETS[0];

    let scale = 1;
    if (preset.id === 'native') {
      scale = 1;
    } else if (preset.longSide) {
      scale = Math.max(0.5, preset.longSide / maxSide);
    }

    const maxPixels = 4096 * 4096;
    let exportW = Math.round(baseW * scale);
    let exportH = Math.round(baseH * scale);
    if (exportW * exportH > maxPixels) {
      scale = Math.sqrt(maxPixels / (baseW * baseH));
      exportW = Math.round(baseW * scale);
      exportH = Math.round(baseH * scale);
    }

    const megaPixels = ((exportW * exportH) / 1000000).toFixed(1);
    return {
      width: exportW,
      height: exportH,
      megaPixels,
      scale: Math.round(scale * 100) / 100,
    };
  }, [nativeDims, selectedPreset]);

  // Suggested clean file name
  const previewFilename = useMemo(() => {
    const roomName = (roomInfo?.filename || roomInfo?.key || 'Room').replace(/[^a-zA-Z0-9_-]/g, '_');
    const tileName = (tileInfo?.name || 'Designed').replace(/[^a-zA-Z0-9_-]/g, '_');
    const resName = selectedPreset.toUpperCase();
    const fmt = FORMATS.find((f) => f.id === format) || FORMATS[0];
    return `TileVerz_${roomName}_${tileName}_${resName}.${fmt.ext}`;
  }, [roomInfo, tileInfo, selectedPreset, format]);

  if (!open) return null;

  const handleDownload = async () => {
    if (isExporting || !engineRef?.current) return;
    setIsExporting(true);
    setProgressStatus('Initializing high-definition compositor...');
    setProgressPct(10);

    try {
      const activePreset = PRESETS.find((p) => p.id === selectedPreset);
      const watermarkConfig = includeWatermark
        ? {
            enabled: true,
            brand: 'TileVerz Visualizer',
            title: roomInfo?.filename || roomInfo?.name || 'Room Visualization',
            tileName: tileInfo?.name || null,
            tileSize: tileInfo?.sizeLabel || null,
            surface: surfaceLabel || null,
          }
        : { enabled: false };

      const res = await engineRef.current.downloadHD({
        resolution: activePreset.id,
        scale: calculatedDims.scale,
        format,
        quality: 0.95,
        watermark: watermarkConfig,
        roomName: roomInfo?.filename || 'room',
        tileName: tileInfo?.name || 'tile',
        filename: previewFilename,
        onProgress: (msg, pct) => {
          setProgressStatus(msg);
          setProgressPct(pct);
        },
      });

      toastSuccess(`HD Image (${res.width} × ${res.height} px) downloaded successfully!`);
      onClose();
    } catch (err) {
      console.error('HD Download failed:', err);
      toastError(err.message || 'Failed to download HD image');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(15, 23, 42, 0.82)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
          borderRadius: '20px',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.65), 0 0 40px rgba(249, 115, 22, 0.1)',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          position: 'relative',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            background: 'rgba(30, 41, 59, 0.95)',
            backdropFilter: 'blur(10px)',
            zIndex: 10,
            borderTopLeftRadius: '20px',
            borderTopRightRadius: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ea580c 0%, #f97316 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 15px rgba(249, 115, 22, 0.35)',
              }}
            >
              <Download size={20} color="#fff" />
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: '18px',
                  fontWeight: 800,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  letterSpacing: '-0.02em',
                }}
              >
                Export HD Image
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    padding: '2px 8px',
                    borderRadius: '20px',
                    background: 'linear-gradient(90deg, #ea580c, #f97316)',
                    color: '#fff',
                  }}
                >
                  HD Studio
                </span>
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                Ultra-high resolution rendering with photorealistic reflections & shadows
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              color: '#94a3b8',
              cursor: isExporting ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Section 1: Resolution Presets */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
              }}
            >
              <label
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Maximize2 size={14} color="#f97316" /> Output Quality & Resolution
              </label>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                Current Canvas: {nativeDims.width} × {nativeDims.height} px
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '10px',
              }}
            >
              {PRESETS.map((preset) => {
                const isSelected = selectedPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setSelectedPreset(preset.id)}
                    style={{
                      padding: '14px 12px',
                      borderRadius: '14px',
                      border: isSelected
                        ? '2px solid #f97316'
                        : '1px solid rgba(255, 255, 255, 0.09)',
                      background: isSelected
                        ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.18) 0%, rgba(30, 41, 59, 0.8) 100%)'
                        : 'rgba(30, 41, 59, 0.5)',
                      textAlign: 'left',
                      cursor: isExporting ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                      position: 'relative',
                      boxShadow: isSelected ? '0 8px 20px rgba(249, 115, 22, 0.25)' : 'none',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '6px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 800,
                          color: isSelected ? '#ffffff' : '#e2e8f0',
                        }}
                      >
                        {preset.tag}
                      </span>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          background: preset.badgeBg,
                          color: preset.badgeColor,
                        }}
                      >
                        {preset.badge}
                      </span>
                    </div>

                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#f97316' }}>
                      {preset.label}
                    </div>

                    <div
                      style={{
                        fontSize: '10px',
                        color: '#94a3b8',
                        marginTop: '6px',
                        lineHeight: '1.35',
                      }}
                    >
                      {preset.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Format & Watermark */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px',
            }}
          >
            {/* Format Selection */}
            <div
              style={{
                background: 'rgba(30, 41, 59, 0.45)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '14px',
                padding: '14px 16px',
              }}
            >
              <label
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '10px',
                }}
              >
                <FileImage size={14} color="#f97316" /> Image File Format
              </label>

              <div style={{ display: 'flex', gap: '8px' }}>
                {FORMATS.map((fmt) => {
                  const isSelected = format === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setFormat(fmt.id)}
                      style={{
                        flex: 1,
                        padding: '10px 8px',
                        borderRadius: '10px',
                        border: isSelected
                          ? '1.5px solid #f97316'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        background: isSelected ? 'rgba(249, 115, 22, 0.15)' : 'rgba(15, 23, 42, 0.6)',
                        color: isSelected ? '#ffffff' : '#94a3b8',
                        fontSize: '11px',
                        fontWeight: 700,
                        textAlign: 'center',
                        cursor: isExporting ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div>{fmt.label}</div>
                      <div style={{ fontSize: '9px', fontWeight: 500, color: '#64748b', marginTop: '2px' }}>
                        {fmt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Watermark / Specification Card Option */}
            <div
              style={{
                background: 'rgba(30, 41, 59, 0.45)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '14px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <label
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginBottom: '6px',
                  }}
                >
                  <ShieldCheck size={14} color="#f97316" /> Tile Specification Card
                </label>
                <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', lineHeight: '1.4' }}>
                  Includes tile name, dimensions, surface type, and subtle TileVerz watermark at the corner.
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: '12px',
                  paddingTop: '8px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <span style={{ fontSize: '11px', fontWeight: 600, color: includeWatermark ? '#f97316' : '#64748b' }}>
                  {includeWatermark ? 'Enabled (Spec Card Included)' : 'Disabled (100% Clean Image)'}
                </span>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setIncludeWatermark((prev) => !prev)}
                  style={{
                    width: '42px',
                    height: '24px',
                    borderRadius: '12px',
                    background: includeWatermark ? '#f97316' : '#334155',
                    border: 'none',
                    cursor: isExporting ? 'not-allowed' : 'pointer',
                    position: 'relative',
                    transition: 'background 0.2s ease',
                  }}
                >
                  <div
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      position: 'absolute',
                      top: '3px',
                      left: includeWatermark ? '21px' : '3px',
                      transition: 'left 0.2s ease',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    }}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Section 3: Summary Banner */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.65)',
              borderRadius: '14px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: 700 }}>
                  Output Dimensions
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#f8fafc', marginTop: '2px' }}>
                  {calculatedDims.width} × {calculatedDims.height} px
                </div>
              </div>

              <div style={{ width: '1px', height: '24px', background: 'rgba(255, 255, 255, 0.1)' }} />

              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: 700 }}>
                  Megapixels
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#38bdf8', marginTop: '2px' }}>
                  {calculatedDims.megaPixels} MP
                </div>
              </div>

              <div style={{ width: '1px', height: '24px', background: 'rgba(255, 255, 255, 0.1)' }} />

              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: 700 }}>
                  Scale Multiplier
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#a855f7', marginTop: '2px' }}>
                  {calculatedDims.scale}x
                </div>
              </div>
            </div>

            <div style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
              File: {previewFilename}
            </div>
          </div>

          {/* Progress state banner while exporting */}
          {isExporting && (
            <div
              style={{
                background: 'rgba(249, 115, 22, 0.12)',
                border: '1px solid rgba(249, 115, 22, 0.3)',
                borderRadius: '12px',
                padding: '12px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                animation: 'pulse 1.5s infinite',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#fed7aa', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Loader2 size={14} className="animate-spin" /> {progressStatus || 'Generating HD Export...'}
                </span>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#f97316' }}>{progressPct}%</span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '6px',
                  background: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '3px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, #ea580c, #f97316)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '16px 24px 20px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '12px',
            background: 'rgba(15, 23, 42, 0.95)',
            borderBottomLeftRadius: '20px',
            borderBottomRightRadius: '20px',
          }}
        >
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            style={{
              padding: '10px 18px',
              borderRadius: '10px',
              background: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#94a3b8',
              fontSize: '13px',
              fontWeight: 600,
              cursor: isExporting ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            style={{
              padding: '10px 24px',
              borderRadius: '10px',
              background: isExporting
                ? '#9a3412'
                : 'linear-gradient(135deg, #ea580c 0%, #f97316 100%)',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 800,
              cursor: isExporting ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: isExporting ? 'none' : '0 4px 16px rgba(249, 115, 22, 0.4)',
              transition: 'all 0.2s ease',
            }}
          >
            {isExporting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Rendering {selectedPreset.toUpperCase()}...
              </>
            ) : (
              <>
                <Download size={16} /> Download {PRESETS.find((p) => p.id === selectedPreset)?.tag} Image
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
