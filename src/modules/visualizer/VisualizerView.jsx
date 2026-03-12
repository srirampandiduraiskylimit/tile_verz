import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import VisualizerEngine from './VisualizerEngine';
import Visualizer2D from './Visualizer2D';
import { ModelLoaderOverlay } from '../../components/LoadingFallback';
import { Box, LayoutDashboard, Home, Eye, Monitor, Square, Bath, Layers, RotateCcw, LayoutGrid, Building2 } from 'lucide-react';
// 3D view: root-based paths (public/3Dmodels)
const MODELS_3D = [
    { id: 'room', name: 'Standard Room', path: '/3Dmodels/room.glb', icon: <Home size={20} /> },
    // { id: 'apartment', name: 'Apartment Interior', path: '/3Dmodels/apertment_interior.glb', icon: <LayoutDashboard size={20} /> },
    // { id: 'modern', name: 'Modern Apartment', path: '/3Dmodels/modern_apartment.glb', icon: <Building2 size={20} /> },
    // { id: 'staircase', name: 'Staircase', path: '/3Dmodels/staircase_building_staircase_-_17mb.glb', icon: <Box size={20} /> },
];

// 2D view: root-based paths (public/2Dmodels)
const MODELS_2D = [
    // { id: 'concrete-wall', name: 'Concrete Wall', path: '/2Dmodels/concrette_wall.glb', icon: <Square size={20} /> },
    { id: 'home-corner', name: 'Home Corner', path: '/2Dmodels/home_corner.glb', icon: <Home size={20} /> },
    { id: 'industrial-bathroom', name: 'Industrial Bathroom', path: '/2Dmodels/industrial_bathroom_model.glb', icon: <Bath size={20} /> },
    // { id: 'subway-wall', name: 'Tileable Subway Wall', path: '/2Dmodels/tileable_subway_wall.glb', icon: <Layers size={20} /> },
];

const GUEST_2D_LIMIT_MS = 10 * 60 * 1000;

const INITIAL_PERSISTED = {
    floor: { designs: [], settings: { layout: 'straight', groutSize: 2, groutColor: '#808080', solidColor: null } },
    wall: { designs: [], settings: { layout: 'straight', groutSize: 2, groutColor: '#808080', solidColor: null } },
    sofa: { designs: [], settings: { layout: 'straight', groutSize: 2, groutColor: '#808080', solidColor: null } },
    curtain: { designs: [], settings: { layout: 'straight', groutSize: 2, groutColor: '#808080', solidColor: null } },
};

const VisualizerView = () => {
    const { user, guestSessionExpiry, isGuestSessionValid } = useApp();
    const [viewMode, setViewMode] = useState('3D');
    const [selectedModel3D, setSelectedModel3D] = useState(MODELS_3D[0]);
    const [selectedModel2D, setSelectedModel2D] = useState(MODELS_2D[0]);
    const [activeMeshType, setActiveMeshType] = useState('floor');
    const [guestRemainingSec, setGuestRemainingSec] = useState(null);
    const [modelLoading, setModelLoading] = useState(true);
    const [floorArea, setFloorArea] = useState(null);
    const [floorDimensions, setFloorDimensions] = useState({ width: 0, length: 0 });
    const [persistedSettings, setPersistedSettings] = useState(INITIAL_PERSISTED);

    const isGuest = user && user.role === 'guest';

    // Reset loading state on model or view mode change
    useEffect(() => {
        setModelLoading(true);
        // Safety timeout: dismiss loading if model callbacks don't fire (e.g. 2D view)
        const t = setTimeout(() => setModelLoading(false), 3000);
        return () => clearTimeout(t);
    }, [viewMode, selectedModel3D?.path, selectedModel2D?.path]);

    const handleModelReady = useCallback(() => {
        setModelLoading(false);
    }, []);

    const handleModelError = useCallback(() => {
        setModelLoading(false);
    }, []);

    useEffect(() => {
        if (!isGuest || viewMode !== '2D' || !guestSessionExpiry) {
            setGuestRemainingSec(null);
            return;
        }
        const tick = () => {
            const rem = Math.max(0, Math.ceil((guestSessionExpiry - Date.now()) / 1000));
            setGuestRemainingSec(rem);
            if (rem <= 0) setViewMode('3D');
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [isGuest, viewMode, guestSessionExpiry]);

    useEffect(() => {
        if (isGuest && viewMode === '2D' && !isGuestSessionValid()) setViewMode('3D');
    }, [isGuest, viewMode, isGuestSessionValid]);

    const models = useMemo(() => viewMode === '3D' ? MODELS_3D : MODELS_2D, [viewMode]);
    const selectedModel = viewMode === '3D' ? selectedModel3D : selectedModel2D;
    const setSelectedModel = viewMode === '3D' ? setSelectedModel3D : setSelectedModel2D;

    const handleUpdateSettings = useCallback((meshType, designs, settings) => {
        setPersistedSettings(prev => ({
            ...prev,
            [meshType]: { designs, settings }
        }));
        setActiveMeshType(meshType);
    }, []);

    const handleReset = useCallback(() => {
        setPersistedSettings(INITIAL_PERSISTED);
    }, []);

    const appliedCount = useMemo(() => {
        return Object.keys(persistedSettings).reduce((acc, key) => acc + (persistedSettings[key]?.designs?.length || 0), 0);
    }, [persistedSettings]);

    return (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
            {isGuest && viewMode === '2D' && guestRemainingSec !== null && (
                <div style={{
                    position: 'absolute',
                    top: 20,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 101,
                    background: guestRemainingSec <= 60 ? '#fef2f2' : 'rgba(255,255,255,0.98)',
                    border: `1px solid ${guestRemainingSec <= 60 ? '#fecaca' : '#e2e8f0'}`,
                    color: guestRemainingSec <= 60 ? '#991b1b' : '#0f172a',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: '600',
                    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}>
                    {guestRemainingSec > 0
                        ? `Guest: ${Math.floor(guestRemainingSec / 60)} min ${guestRemainingSec % 60} s left for 2D view`
                        : 'Guest 2D time ended. Switch to 3D or log in for full access.'}
                </div>
            )}
            {/* View Toggle */}
            <div style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                zIndex: 100,
                display: 'flex',
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(12px)',
                borderRadius: '12px',
                padding: '4px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
            }}>
                <button
                    onClick={() => setViewMode('3D')}
                    style={{
                        padding: '8px 16px',
                        background: viewMode === '3D' ? '#dc2626' : 'transparent',
                        color: viewMode === '3D' ? 'white' : '#64748b',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: '600',
                        fontSize: '14px',
                        transition: 'all 0.2s'
                    }}
                >
                    <Eye size={16} /> 3D View
                </button>
                <button
                    onClick={() => setViewMode('2D')}
                    style={{
                        padding: '8px 16px',
                        background: viewMode === '2D' ? '#dc2626' : 'transparent',
                        color: viewMode === '2D' ? 'white' : '#64748b',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: '600',
                        fontSize: '14px',
                        transition: 'all 0.2s'
                    }}
                >
                    <Monitor size={16} /> 2D View
                </button>
            </div>

            {/* Model Selector Sidebar */}
            <div style={{
                position: 'absolute',
                left: '20px',
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 100,
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(12px)',
                padding: '15px',
                borderRadius: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
            }}>
                <div style={{ color: '#64748b', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px', textAlign: 'center' }}>{viewMode === '3D' ? '3D Models' : '2D Models'}</div>
                <div style={{ display: 'flex', gap: '4px', marginBottom: '10px' }}>
                    <button
                        onClick={() => setActiveMeshType('wall')}
                        title="Wall"
                        style={{
                            flex: 1,
                            padding: '6px 8px',
                            fontSize: '10px',
                            fontWeight: '600',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            background: activeMeshType === 'wall' ? '#dc2626' : '#f1f5f9',
                            color: activeMeshType === 'wall' ? 'white' : '#64748b',
                        }}
                    >Wall</button>
                    <button
                        onClick={() => setActiveMeshType('floor')}
                        title="Floor"
                        style={{
                            flex: 1,
                            padding: '6px 8px',
                            fontSize: '10px',
                            fontWeight: '600',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            background: activeMeshType === 'floor' ? '#dc2626' : '#f1f5f9',
                            color: activeMeshType === 'floor' ? 'white' : '#64748b',
                        }}
                    >Floor</button>
                </div>
                {models.map((model) => (
                    <button
                        key={model.id}
                        onClick={() => setSelectedModel(model)}
                        title={model.name}
                        style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '12px',
                            border: 'none',
                            background: selectedModel.id === model.id ? '#dc2626' : '#f1f5f9',
                            color: selectedModel.id === model.id ? 'white' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            boxShadow: selectedModel.id === model.id ? '0 2px 8px rgba(14, 165, 233, 0.35)' : 'none'
                        }}
                        onMouseEnter={(e) => {
                            if (selectedModel.id !== model.id) {
                                e.currentTarget.style.background = '#e2e8f0';
                                e.currentTarget.style.color = '#0f172a';
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (selectedModel.id !== model.id) {
                                e.currentTarget.style.background = '#f1f5f9';
                                e.currentTarget.style.color = '#64748b';
                            }
                        }}
                    >
                        {model.icon}
                    </button>
                ))}
            </div>

            {/* Model Label */}
            <div style={{
                position: 'absolute',
                top: '20px',
                left: '20px',
                zIndex: 100,
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(8px)',
                padding: '8px 16px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                color: '#0f172a',
                fontSize: '14px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
            }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px rgba(16, 185, 129, 0.5)' }}></div>
                {selectedModel.name}
            </div>

            <div style={{ flex: 1, position: 'relative', minHeight: '60vh', minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {modelLoading && <ModelLoaderOverlay />}
                {viewMode === '3D' ? (
                    <VisualizerEngine
                        modelPath={selectedModel?.path || MODELS_3D[0].path}
                        persistedSettings={persistedSettings}
                        onUpdateSettings={handleUpdateSettings}
                        floorArea={floorArea}
                        setFloorArea={setFloorArea}
                        floorDimensions={floorDimensions}
                        setFloorDimensions={setFloorDimensions}
                        activeMeshType={activeMeshType}
                        onModelReady={handleModelReady}
                        onModelError={handleModelError}
                    />
                ) : (
                    <Visualizer2D
                        key={`2d-${selectedModel?.path || MODELS_2D[0].path}`}
                        modelPath={selectedModel?.path || MODELS_2D[0].path}
                        persistedSettings={persistedSettings}
                        onUpdateSettings={handleUpdateSettings}
                        floorArea={floorArea}
                        setFloorArea={setFloorArea}
                        floorDimensions={floorDimensions}
                        setFloorDimensions={setFloorDimensions}
                        activeMeshType={activeMeshType}
                    />
                )}
            </div>

            {/* Applied Products Bar - Tilesview style */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 20px',
                background: 'rgba(255,255,255,0.98)',
                borderTop: '1px solid #e2e8f0',
                gap: '16px',
                flexWrap: 'wrap',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0f172a', fontWeight: '600', fontSize: '14px' }}>
                        <LayoutGrid size={20} color="#dc2626" />
                        {appliedCount > 0 ? (
                            <span>{appliedCount} Applied {appliedCount === 1 ? 'Product' : 'Products'}</span>
                        ) : (
                            <span style={{ color: '#64748b', fontWeight: '500' }}>Click a surface to apply tiles</span>
                        )}
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                        onClick={handleReset}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            fontSize: '13px',
                            fontWeight: '600',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            background: '#f8fafc',
                            color: '#64748b',
                            cursor: 'pointer',
                        }}
                    >
                        <RotateCcw size={16} /> Reset
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VisualizerView;
