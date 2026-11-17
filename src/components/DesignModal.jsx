import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import ReactDOM from "react-dom";
import { X, Info, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { assetUrl } from "../config/assets";

const DESIGN_OPTIONS = {
    floor: [
        { name: "Calacatta Marble", image: "/designs/marble_tile_premium.png", dimensions: { width: 2, height: 2 }, category: "Bathroom", description: "Premium white marble." },
        { name: "Lux Walnut", image: "/designs/walnut_wood_tile_premium.png", dimensions: { width: 2, height: 4 }, category: "Kitchen", description: "Deep walnut wood." },
        { name: "Grey Stone", image: "/designs/grey_tiles_13_diffuse.png", dimensions: { width: 2, height: 2 }, category: "Bathroom" },
        { name: "Mediterranean", image: "/designs/patterned_tile_premium.png", dimensions: { width: 1, height: 1 }, category: "General" },
        { name: "Quincy Brown", image: "/designs/QUINCY BROWN_F1.png", dimensions: { width: 2, height: 2 }, category: "General" },
        { name: "Classic Beige", image: "/designs/tile1.png", dimensions: { width: 1.5, height: 1.5 }, category: "Kitchen" },
        { name: "Modern Slate", image: "/designs/tiles11.png", dimensions: { width: 2, height: 1 }, category: "General" },
        { name: "Ivory Polished", image: "/designs/88c9aeef8461616aa29f2fb8a80edb92.png", dimensions: { width: 2, height: 2 }, category: "General" },
        { name: "Earth Mosaic", image: "/designs/13_1_1_r.png", dimensions: { width: 2, height: 2 }, category: "General" },
        { name: "Kitchen Slate", image: "/designs/tile04light003.png", dimensions: { width: 2, height: 2 }, category: "Kitchen" },
        { name: "Grey Texture", image: "/designs/6c88f6798415262450595a1be40363cb.png", dimensions: { width: 2, height: 2 }, category: "Kitchen" },
        { name: "Sandy Granite", image: "/designs/5229950566_b9551d44e6_b.png", dimensions: { width: 2, height: 2 }, category: "General" },
        { name: "Polished Concrete", image: "/designs/88c9aeef8461616aa29f2fb8a80edb921.png", dimensions: { width: 2, height: 2 }, category: "General" },
        // New Shot-1 Textures
        { name: "Shot-1 Tile 01", image: "/texture/shot-1/maps/shingetu0001.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Tile 02", image: "/texture/shot-1/maps/shingetu0002.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Tile 12", image: "/texture/shot-1/maps/shingetu0012.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Tile 35", image: "/texture/shot-1/maps/shingetu0035.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Tile 41", image: "/texture/shot-1/maps/shingetu0041.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Tile 53", image: "/texture/shot-1/maps/shingetu0053.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Asset 11", image: "/texture/shot-1/maps/3dfreehub-0000037173-1-assets-0011.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Asset 44", image: "/texture/shot-1/maps/3dfreehub-0000037173-1-assets-0044.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        // DDS Textures
        { name: "Apollo White (DDS)", image: "/dds/ImageToStl.com__APOLLO+WHITE+Double+Charge+600+x+600+MM-TilesDisplay (1).dds", dimensions: { width: 2, height: 2 }, category: "DDS" },
        { name: "Apollo White 2 (DDS)", image: "/dds/ImageToStl.com__APOLLO+WHITE+Double+Charge+600+x+600+MM-TilesDisplay (2).dds", dimensions: { width: 2, height: 2 }, category: "DDS" },
    ],
    wall: [
        { name: "Marble Accent", image: "/designs/marble_tile_premium.png", dimensions: { width: 2, height: 2 }, category: "Bathroom" },
        { name: "Slate Texture", image: "/designs/tiles11.png", dimensions: { width: 2, height: 2 }, category: "Kitchen" },
        { name: "Geometric Teal", image: "/designs/patterned_tile_premium.png", dimensions: { width: 1, height: 1 }, category: "General" },
        { name: "Beige Soft", image: "/designs/tile1.png", dimensions: { width: 2, height: 2 }, category: "Kitchen" },
        { name: "Luxury Mural", image: "/designs/luxury_kitchen_mockup.png", dimensions: { width: 4, height: 2 }, category: "Kitchen" },
        { name: "Bathroom Mural", image: "/designs/minimalist_bathroom_mockup.png", dimensions: { width: 4, height: 2 }, category: "Bathroom" },
        // New Shot-1 Textures for Wall
        { name: "Shot-1 Wall 01", image: "/texture/shot-1/maps/shingetu0001.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Wall 45", image: "/texture/shot-1/maps/shingetu0045.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
        { name: "Shot-1 Wall 80", image: "/texture/shot-1/maps/shingetu0080.png", dimensions: { width: 2, height: 2 }, category: "Shot-1" },
    ],
    sofa: [
        { name: "Sofa Texture 1", image: "/designs/sofa.png" },
        { name: "Grey Fabric", image: "/designs/grey_tiles_13_diffuse.png" },
        { name: "Walnut Base", image: "/designs/walnut_wood_tile_premium.png" },
    ],
    curtain: [
        { name: "Light Sheer", image: "/designs/tile1.png" },
        { name: "Textured Shade", image: "/designs/tiles11.png" },
    ],
};

const CATEGORIES = ["All", "General", "Kitchen", "Bathroom", "Shot-1", "DDS"];

const LAYOUT_OPTIONS = [
    { id: 'straight', label: 'Straight' },
    { id: 'diagonal', label: 'Diagonal' },
    { id: 'herringbone', label: 'Herringbone' },
    { id: 'basketweave', label: 'Basket Weave' },
    { id: 'brick', label: 'Brick' },
    { id: 'random', label: 'Random' },
    { id: 'row', label: 'Row (Bottom-to-Top)' },
    { id: 'column', label: 'Column (Left-to-Right)' },
    { id: 'grid', label: 'Grid' },
];

const GROUT_COLORS = [
    { name: 'White', value: '#ffffff' },
    { name: 'Light Grey', value: '#d1d5db' },
    { name: 'Grey', value: '#808080' },
    { name: 'Slate Grey', value: '#708090' },
    { name: 'Dark Grey', value: '#4b5563' },
    { name: 'Black', value: '#000000' },
    { name: 'Beige', value: '#f5f5dc' },
];

function DesignModal({
    open,
    meshType,
    onClose,
    onApply,
    floorArea,
    persistedDesigns = [],
    persistedSettings = { layout: 'straight', groutSize: 0, groutColor: 'transparent' }
}) {
    const [selectedDesigns, setSelectedDesigns] = useState(persistedDesigns);
    const [layout, setLayout] = useState(persistedSettings?.layout || 'straight');
    const [groutSize, setGroutSize] = useState(persistedSettings?.groutSize ?? 0);
    const [groutColor, setGroutColor] = useState(persistedSettings?.groutColor || 'transparent');
    const [solidColor, setSolidColor] = useState(persistedSettings?.solidColor || null);
    const [rowCount, setRowCount] = useState(persistedSettings?.rowCount ?? (meshType === 'floor' ? 4 : 1));
    const [columnCount, setColumnCount] = useState(persistedSettings?.columnCount ?? 1);
    const [singlePatternMode, setSinglePatternMode] = useState(
        persistedSettings?.singlePatternMode ?? (persistedSettings?.rowCount === 1 && persistedSettings?.columnCount === 1 && meshType !== 'floor')
    );
    const [tileSpans, setTileSpans] = useState(persistedSettings?.tileSpans || {});
    const [activeCategory, setActiveCategory] = useState("All");
    const isFirstLoad = useRef(true);
    const [contentReady, setContentReady] = useState(false);

    // Defer heavy content so modal opens instantly without hanging
    useEffect(() => {
        if (!open) {
            setContentReady(false);
            return;
        }
        const id = requestAnimationFrame(() => {
            setTimeout(() => setContentReady(true), 0);
        });
        return () => cancelAnimationFrame(id);
    }, [open]);

    // Sync local state when modal opens or meshType changes
    useEffect(() => {
        if (open) {
            setSelectedDesigns(persistedDesigns || []);
            setLayout(persistedSettings?.layout || 'straight');
            setGroutSize(persistedSettings?.groutSize ?? 0);
            setGroutColor(persistedSettings?.groutColor || '#808080');
            setSolidColor(persistedSettings?.solidColor || null);
            setRowCount(persistedSettings?.rowCount ?? 1);
            setColumnCount(persistedSettings?.columnCount ?? 1);
            setSinglePatternMode(persistedSettings?.singlePatternMode ?? (persistedSettings?.rowCount === 1 && persistedSettings?.columnCount === 1));
            isFirstLoad.current = true;
        }
    }, [open, meshType, persistedDesigns, persistedSettings]);

    // Auto-Apply Logic: Trigger apply when settings change (debounced to avoid UI hang)
    useEffect(() => {
        if (isFirstLoad.current) {
            isFirstLoad.current = false;
            return;
        }
        if (!contentReady) return;

        const timer = setTimeout(() => {
            const effectiveRows = singlePatternMode ? 1 : rowCount;
            const effectiveCols = singlePatternMode ? 1 : columnCount;
            onApply(selectedDesigns, {
                layout,
                groutSize,
                groutColor,
                solidColor,
                rowCount: effectiveRows,
                columnCount: effectiveCols,
                singlePatternMode,
                tileSpans
            });
        }, 600);

        return () => clearTimeout(timer);
    }, [contentReady, layout, groutSize, groutColor, selectedDesigns, solidColor, rowCount, columnCount, singlePatternMode, tileSpans, onApply]);

    const options = useMemo(() => DESIGN_OPTIONS[meshType] || [], [meshType]);
    const filteredOptions = useMemo(
        () => (activeCategory === "All" ? options : options.filter(opt => opt.category === activeCategory)),
        [options, activeCategory]
    );

    const MAX_SELECTED_TILES = 15;

    const toggleDesign = useCallback((opt) => {
        setSolidColor(null); // Clear solid color when a design is picked
        setSelectedDesigns(prev => {
            const isSelected = prev.find(d => d.name === opt.name);
            if (isSelected) {
                return prev.filter(d => d.name !== opt.name);
            } else {
                if (prev.length >= MAX_SELECTED_TILES) return prev;
                return [...prev, opt];
            }
        });
    }, []);

    const toggleSolidColor = useCallback((color) => {
        setSelectedDesigns([]); // Clear designs when solid color is picked
        setSolidColor(color);
    }, []);

    const removeDesign = useCallback((index) => {
        setSelectedDesigns(prev => prev.filter((_, i) => i !== index));
    }, []);

    const handleApplySelection = useCallback(() => {
        const effectiveRows = singlePatternMode ? 1 : rowCount;
        const effectiveCols = singlePatternMode ? 1 : columnCount;
        onApply(selectedDesigns, { layout, groutSize, groutColor, solidColor, rowCount: effectiveRows, columnCount: effectiveCols, singlePatternMode, tileSpans });
    }, [selectedDesigns, layout, groutSize, groutColor, solidColor, rowCount, columnCount, singlePatternMode, tileSpans, onApply]);

    const updateTileSpan = useCallback((tileName, field, value) => {
        setTileSpans(prev => ({
            ...prev,
            [tileName]: { ...prev[tileName], [field]: value }
        }));
    }, []);

    if (!meshType || !open) return null;

    const modalContent = (
        <AnimatePresence>
            {open && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(0, 0, 0, 0.25)",
                            backdropFilter: "blur(4px)",
                            zIndex: 2000,
                        }}
                    />

                    {/* Flexbox wrapper so modal stays centered regardless of Framer Motion transform */}
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 2001,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "1rem",
                            pointerEvents: "none",
                        }}
                    >
                        <motion.div
                            initial={{ opacity: 0, y: 20, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 20, scale: 0.98 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            className="design-modal"
                            style={{
                                pointerEvents: "auto",
                                width: "95%",
                                maxWidth: 900,
                                minWidth: 320,
                                minHeight: 360,
                                background: "#ffffff",
                                backdropFilter: "blur(24px)",
                                border: "1px solid #e2e8f0",
                                borderRadius: "1.5rem",
                                padding: "1rem",
                                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.2)",
                                color: "#0f172a",
                                display: "flex",
                                flexDirection: "column",
                                maxHeight: "90vh",
                                overflow: "hidden",
                            }}
                        >
                            <style>{`
                            .design-modal { overflow: hidden; box-sizing: border-box; }
                            .design-modal * { box-sizing: border-box; }
                            .design-modal-body {
                                flex: 1;
                                min-height: 0;
                                overflow-y: auto;
                                overflow-x: hidden;
                                display: flex;
                                flex-direction: column;
                                -webkit-overflow-scrolling: touch;
                                scrollbar-gutter: stable;
                            }
                            .design-modal-body::-webkit-scrollbar { width: 10px; }
                            .design-modal-body::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 5px; }
                            .design-modal-body::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 5px; }
                            .design-modal-body::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
                            .design-modal-content {
                                display: flex;
                                gap: 1rem;
                                overflow: hidden;
                                min-height: 0;
                                flex: 1 1 auto;
                            }
                            .design-modal-tiles {
                                flex: 1 1 200px;
                                min-width: 180px;
                                min-height: 220px;
                                overflow-y: auto;
                                overflow-x: hidden;
                                -webkit-overflow-scrolling: touch;
                            }
                            .design-modal-tiles .tile-grid-inner {
                                display: grid;
                                grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
                                gap: 0.6rem;
                                min-height: 180px;
                            }
                            .design-modal-right {
                                flex: 0 1 260px;
                                min-width: 180px;
                                min-height: 0;
                                overflow-y: auto;
                                overflow-x: hidden;
                                -webkit-overflow-scrolling: touch;
                                scrollbar-gutter: stable;
                            }
                            .design-modal-right::-webkit-scrollbar { width: 8px; }
                            .design-modal-right::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 4px; }
                            .design-modal-right::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
                            .design-modal-footer {
                                flex-shrink: 0;
                                display: flex;
                                flex-wrap: wrap;
                                gap: 0.75rem;
                                align-items: center;
                                justify-content: space-between;
                                margin-top: 0;
                                padding: 1rem 0 0;
                                border-top: 1px solid #e2e8f0;
                                background: #fff;
                            }
                            .design-modal-footer .footer-tiles {
                                flex: 1 1 180px;
                                min-width: 0;
                                overflow-x: auto;
                                -webkit-overflow-scrolling: touch;
                            }
                            .design-modal-footer .footer-buttons {
                                display: flex;
                                gap: 0.5rem;
                                flex-shrink: 0;
                            }
                            @media (max-width: 900px) {
                                .design-modal-content {
                                    flex-direction: column;
                                    overflow-y: auto;
                                    min-height: 280px;
                                }
                                .design-modal-tiles {
                                    min-height: 220px;
                                    min-width: 100%;
                                    flex: 0 0 auto;
                                }
                                .design-modal-tiles .tile-grid-inner {
                                    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
                                }
                                .design-modal-right {
                                    width: 100% !important;
                                    min-width: 100%;
                                    flex: 0 0 auto;
                                    max-height: none;
                                }
                            }
                            @media (max-width: 600px) {
                                .design-modal {
                                    width: calc(100vw - 1rem) !important;
                                    max-width: none !important;
                                    min-width: 0 !important;
                                    max-height: 88vh !important;
                                    padding: 0.75rem !important;
                                    border-radius: 1rem !important;
                                }
                                .design-modal-content { min-height: 240px; }
                                .design-modal-tiles { min-height: 200px; }
                                .design-modal-tiles .tile-grid-inner {
                                    grid-template-columns: repeat(2, 1fr);
                                    min-height: 160px;
                                }
                                .design-modal-footer {
                                    flex-direction: column;
                                    align-items: stretch;
                                }
                                .design-modal-footer .footer-tiles { flex: none; max-height: 80px; }
                                .design-modal-footer .footer-buttons {
                                    width: 100%;
                                    justify-content: stretch;
                                }
                                .design-modal-footer .footer-buttons button {
                                    flex: 1;
                                }
                            }
                        `}</style>
                            {/* Scrollable body: header + category + content */}
                            <div className="design-modal-body">
                                {/* Header - clear title and close */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem", flexShrink: 0 }}>
                                    <div>
                                        <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: "700", color: "#0f172a" }}>
                                            Configure {meshType.charAt(0).toUpperCase() + meshType.slice(1)}
                                        </h2>
                                        <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", color: "#64748b" }}>
                                            Pick tiles, then set pattern and grout. Changes preview in real time.
                                        </p>
                                    </div>
                                    <button
                                        onClick={onClose}
                                        aria-label="Close"
                                        style={{
                                            background: "transparent",
                                            border: "none",
                                            borderRadius: "8px",
                                            width: "36px",
                                            height: "36px",
                                            color: "#64748b",
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            transition: "all 0.2s",
                                            flexShrink: 0
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = "#f1f5f9"; e.currentTarget.style.color = "#0f172a"; }}
                                        onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#64748b"; }}
                                    >
                                        <X size={22} />
                                    </button>
                                </div>

                                {/* Step 1: Category + tiles */}
                                {(meshType === 'floor' || meshType === 'wall') && (
                                    <div style={{ marginBottom: "0.75rem" }}>
                                        <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "#64748b", display: "block", marginBottom: "0.35rem" }}>1. Filter by category</span>
                                        <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                                            {CATEGORIES.map(cat => (
                                                <button
                                                    key={cat}
                                                    onClick={() => setActiveCategory(cat)}
                                                    style={{
                                                        background: activeCategory === cat ? "#000F45" : "#fff",
                                                        color: activeCategory === cat ? "#fff" : "#475569",
                                                        border: `1px solid ${activeCategory === cat ? "#000F45" : "#e2e8f0"}`,
                                                        borderRadius: "8px",
                                                        padding: "0.4rem 0.75rem",
                                                        fontSize: "0.8125rem",
                                                        fontWeight: "500",
                                                        cursor: "pointer",
                                                        whiteSpace: "nowrap",
                                                        transition: "all 0.2s"
                                                    }}
                                                >
                                                    {cat}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {!contentReady ? (
                                    <div style={{ padding: "3rem 2rem", textAlign: "center", color: "#64748b", fontSize: "0.95rem" }}>Loading options…</div>
                                ) : (
                                    <div className="design-modal-content" style={{ flex: 1, minHeight: 0 }}>
                                        {/* Tile Selection - guaranteed space so tiles are always visible */}
                                        <div className="design-modal-tiles" style={{ paddingRight: "0.5rem" }}>
                                            <div className="tile-grid-inner">
                                                {filteredOptions.length > 0 ? filteredOptions.map((opt) => {
                                                    const isSelected = selectedDesigns.some(d => d.name === opt.name);
                                                    return (
                                                        <motion.div
                                                            key={opt.name}
                                                            whileHover={{ y: -4 }}
                                                            whileTap={{ scale: 0.98 }}
                                                            onClick={() => toggleDesign(opt)}
                                                            style={{
                                                                background: isSelected ? "#e0f2fe" : "#f8fafc",
                                                                borderRadius: "1rem",
                                                                border: `2px solid ${isSelected ? "#000F45" : "#e2e8f0"}`,
                                                                overflow: "hidden",
                                                                cursor: "pointer",
                                                                transition: "all 0.2s",
                                                                position: "relative"
                                                            }}
                                                        >
                                                            <div style={{ height: "100px", position: "relative" }}>
                                                                <img
                                                                    src={assetUrl(opt.image) || opt.image}
                                                                    alt={opt.name}
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                                                />
                                                                {isSelected && (
                                                                    <div style={{
                                                                        position: "absolute",
                                                                        inset: 0,
                                                                        background: "rgba(14, 165, 233, 0.2)",
                                                                        display: "flex",
                                                                        alignItems: "center",
                                                                        justifyContent: "center"
                                                                    }}>
                                                                        <div style={{ background: "#000F45", borderRadius: "50%", padding: "6px" }}>
                                                                            <Check size={16} color="white" />
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {opt.category && (
                                                                    <div style={{
                                                                        position: "absolute",
                                                                        bottom: "4px",
                                                                        left: "4px",
                                                                        fontSize: "10px",
                                                                        background: "rgba(0,0,0,0.5)",
                                                                        padding: "2px 6px",
                                                                        borderRadius: "4px",
                                                                        color: "#000F45"
                                                                    }}>
                                                                        {opt.category}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div style={{ padding: "0.5rem" }}>
                                                                <div style={{ fontSize: "0.75rem", fontWeight: "600", color: isSelected ? "#000F45" : "#0f172a" }}>{opt.name}</div>
                                                                {opt.dimensions && (
                                                                    <div style={{ fontSize: "0.65rem", color: "#64748b", marginTop: "2px" }}>
                                                                        {Math.round(opt.dimensions.width * 304.8)}x{Math.round(opt.dimensions.height * 304.8)} mm
                                                                        <span style={{ marginLeft: '4px', opacity: 0.7 }}>
                                                                            ({Math.round(opt.dimensions.width * 30.48)}x{Math.round(opt.dimensions.height * 30.48)} cm)
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </motion.div>
                                                    );
                                                }) : (
                                                    <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "2rem", color: "#64748b" }}>
                                                        No designs found in this category.
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right Side: Pattern & Grout Settings */}
                                        {/* Right Side: Pattern & Grout Settings */}
                                        {(meshType === 'floor' || meshType === 'wall' || meshType === 'sofa' || meshType === 'curtain') && (
                                            <div className="design-modal-right" style={{
                                                width: "280px",
                                                maxWidth: "100%",
                                                background: "#f8fafc",
                                                borderRadius: "1.5rem",
                                                border: "1px solid #e2e8f0",
                                                padding: "1rem",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: "1rem",
                                                overflowY: "auto"
                                            }}>
                                                <div>
                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Universal Color</h4>
                                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "1rem" }}>
                                                        {GROUT_COLORS.map(c => (
                                                            <button
                                                                key={c.value}
                                                                onClick={() => toggleSolidColor(c.value)}
                                                                style={{
                                                                    width: "32px",
                                                                    height: "32px",
                                                                    borderRadius: "8px",
                                                                    background: c.value,
                                                                    border: solidColor === c.value ? "2px solid #000F45" : "1px solid #e2e8f0",
                                                                    cursor: "pointer",
                                                                    transition: "all 0.2s"
                                                                }}
                                                            />
                                                        ))}
                                                        <input
                                                            type="color"
                                                            value={solidColor || "#ffffff"}
                                                            onChange={(e) => toggleSolidColor(e.target.value)}
                                                            style={{ width: "32px", height: "32px", border: "none", background: "none", cursor: "pointer", padding: 0 }}
                                                        />
                                                    </div>

                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Layout & Pattern</h4>
                                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.4rem" }}>
                                                        {LAYOUT_OPTIONS.map(opt => (
                                                            <button
                                                                key={opt.id}
                                                                onClick={() => {
                                                                    setSolidColor(null);
                                                                    setLayout(opt.id);
                                                                }}
                                                                style={{
                                                                    background: layout === opt.id && !solidColor ? "#000F45" : "#f1f5f9",
                                                                    color: layout === opt.id && !solidColor ? "white" : "#64748b",
                                                                    border: "none",
                                                                    borderRadius: "0.6rem",
                                                                    padding: "0.5rem",
                                                                    fontSize: "0.7rem",
                                                                    fontWeight: "600",
                                                                    cursor: "pointer",
                                                                    transition: "all 0.2s"
                                                                }}
                                                            >
                                                                {opt.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div>
                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Global Repeats</h4>
                                                    <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem", cursor: "pointer", fontSize: "0.8rem", color: "#334155" }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={singlePatternMode}
                                                            onChange={(e) => {
                                                                const checked = e.target.checked;
                                                                setSinglePatternMode(checked);
                                                                if (checked) {
                                                                    setRowCount(1);
                                                                    setColumnCount(1);
                                                                }
                                                            }}
                                                            style={{ width: "1rem", height: "1rem", accentColor: "#000F45" }}
                                                        />
                                                        <span>Show one set only (No Repeat)</span>
                                                    </label>
                                                    <p style={{ margin: "0 0 0.75rem 0", fontSize: "0.65rem", color: "#64748b" }}>
                                                        When off: pattern repeats by Global Rows/Cols (1–20). When on: one pattern only, centered on the wall.
                                                    </p>
                                                    <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem", opacity: singlePatternMode ? 0.6 : 1, pointerEvents: singlePatternMode ? "none" : "auto" }}>
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ fontSize: "0.65rem", color: "#64748b" }}>Global Rows: {singlePatternMode ? 1 : rowCount}</div>
                                                            <input
                                                                type="range"
                                                                min="1"
                                                                max="20"
                                                                value={singlePatternMode ? 1 : rowCount}
                                                                onChange={e => {
                                                                    setSinglePatternMode(false); // moving slider = allow repeat/splitting
                                                                    setRowCount(parseInt(e.target.value));
                                                                }}
                                                                style={{ width: "100%", accentColor: "#000F45" }}
                                                                disabled={singlePatternMode}
                                                            />
                                                        </div>
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ fontSize: "0.65rem", color: "#64748b" }}>Global Cols: {singlePatternMode ? 1 : columnCount}</div>
                                                            <input
                                                                type="range"
                                                                min="1"
                                                                max="20"
                                                                value={singlePatternMode ? 1 : columnCount}
                                                                onChange={e => {
                                                                    setSinglePatternMode(false);
                                                                    setColumnCount(parseInt(e.target.value));
                                                                }}
                                                                style={{ width: "100%", accentColor: "#000F45" }}
                                                                disabled={singlePatternMode}
                                                            />
                                                        </div>
                                                    </div>

                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Tile Coverage Ratios</h4>
                                                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                                                        {selectedDesigns.map((design, idx) => {
                                                            const n = selectedDesigns.length;
                                                            const mappingLabel = layout === 'row'
                                                                ? (n <= 3 ? ['Bottom', 'Center', 'Top'][idx] : `Row ${idx + 1}`)
                                                                : (n <= 3 ? ['Left', 'Center', 'Right'][idx] : `Section ${idx + 1}`);
                                                            const weight = tileSpans[design.name]?.weight || 1;

                                                            // Calculate percentage
                                                            const totalWeight = selectedDesigns.reduce((sum, d) => sum + (tileSpans[d.name]?.weight || 1), 0);
                                                            const percentage = Math.round((weight / totalWeight) * 100);
                                                            const dimensionLabel = layout === 'row' ? 'height' : 'width';

                                                            return (
                                                                <div key={design.name} style={{ background: "rgba(255,255,255,0.03)", padding: "0.6rem", borderRadius: "0.75rem", border: "1px solid rgba(255,255,255,0.05)" }}>
                                                                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                                                                        <span style={{ fontSize: "0.7rem", fontWeight: "bold", color: "#000F45" }}>{idx + 1}. {mappingLabel}</span>
                                                                        <span style={{ fontSize: "0.6rem", color: "#64748b" }}>{percentage}% of {dimensionLabel}</span>
                                                                    </div>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                                                                        <div style={{ flex: 1 }}>
                                                                            <input
                                                                                type="range"
                                                                                min="1"
                                                                                max="10"
                                                                                step="1"
                                                                                value={weight}
                                                                                onChange={e => updateTileSpan(design.name, 'weight', parseInt(e.target.value))}
                                                                                style={{ width: "100%", accentColor: "#000F45" }}
                                                                            />
                                                                        </div>
                                                                        <div style={{ fontSize: "0.65rem", color: "#64748b", minWidth: "40px" }}>Ratio: {weight}</div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                        {selectedDesigns.length === 0 && <div style={{ fontSize: "0.65rem", color: "#64748b", fontStyle: "italic" }}>Select tiles to see ratio controls</div>}
                                                    </div>

                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", justifyContent: "space-between" }}>
                                                        Grout Size <span>{groutSize}px</span>
                                                    </h4>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="20"
                                                        value={groutSize}
                                                        onChange={(e) => setGroutSize(parseInt(e.target.value))}
                                                        style={{ width: "100%", accentColor: "#000F45", marginBottom: "0.5rem" }}
                                                        disabled={!!solidColor}
                                                    />

                                                    <h4 style={{ fontSize: "0.7rem", color: "#64748b", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Grout Color</h4>
                                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                                                        {GROUT_COLORS.map(c => (
                                                            <button
                                                                key={c.value}
                                                                onClick={() => setGroutColor(c.value)}
                                                                title={c.name}
                                                                disabled={!!solidColor}
                                                                style={{
                                                                    width: "28px",
                                                                    height: "28px",
                                                                    borderRadius: "50%",
                                                                    background: c.value,
                                                                    border: groutColor === c.value ? "2px solid #000F45" : "1px solid #e2e8f0",
                                                                    cursor: solidColor ? "not-allowed" : "pointer",
                                                                    opacity: solidColor ? 0.3 : 1,
                                                                    padding: 0
                                                                }}
                                                            />
                                                        ))}
                                                        <input
                                                            type="color"
                                                            value={groutColor}
                                                            onChange={(e) => setGroutColor(e.target.value)}
                                                            disabled={!!solidColor}
                                                            style={{ width: "28px", height: "28px", border: "none", background: "none", cursor: solidColor ? "not-allowed" : "pointer", opacity: solidColor ? 0.3 : 1, padding: 0 }}
                                                        />
                                                    </div>
                                                </div>

                                                <div style={{ flex: 1 }} />

                                                <p style={{ fontSize: "0.65rem", color: "#64748b", fontStyle: "italic", textAlign: "center" }}>
                                                    Settings apply in real-time
                                                </p>
                                            </div>
                                        )}

                                    </div>
                                )}
                            </div>
                            {/* Footer pinned to bottom: Selected Tiles + Done + Apply */}
                            <div className="design-modal-footer">
                                <div className="footer-tiles" style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
                                    {selectedDesigns.length > 0 ? (
                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                                            {selectedDesigns.map((d, i) => (
                                                <div key={i} style={{ position: "relative", flexShrink: 0 }}>
                                                    <img
                                                        src={assetUrl(d.image) || d.image}
                                                        alt={d.name}
                                                        style={{ width: "56px", height: "56px", borderRadius: "1rem", objectFit: "cover", border: "2px solid #000F45" }}
                                                    />
                                                    <button
                                                        onClick={() => removeDesign(i)}
                                                        style={{
                                                            position: "absolute",
                                                            top: -6,
                                                            right: -6,
                                                            background: "#ef4444",
                                                            color: "white",
                                                            border: "none",
                                                            width: "18px",
                                                            height: "18px",
                                                            borderRadius: "50%",
                                                            display: "flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            cursor: "pointer",
                                                            boxShadow: "0 2px 4px rgba(0,0,0,0.3)"
                                                        }}
                                                    >
                                                        <X size={10} strokeWidth={3} />
                                                    </button>
                                                    <div style={{
                                                        position: "absolute",
                                                        bottom: -4,
                                                        left: -4,
                                                        background: "#000F45",
                                                        color: "white",
                                                        fontSize: "9px",
                                                        fontWeight: "bold",
                                                        width: "16px",
                                                        height: "16px",
                                                        borderRadius: "4px",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center"
                                                    }}>
                                                        {i + 1}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#64748b" }}>
                                            <Info size={16} />
                                            <p style={{ margin: 0, fontSize: "0.8rem" }}>Choose up to {MAX_SELECTED_TILES} tiles to create a pattern</p>
                                        </div>
                                    )}
                                </div>

                                <div className="footer-buttons">
                                    <button
                                        onClick={onClose}
                                        style={{
                                            background: "#f1f5f9",
                                            color: "#0f172a",
                                            border: "none",
                                            borderRadius: "1rem",
                                            padding: "0.75rem 1.5rem",
                                            fontWeight: "600",
                                            fontSize: "0.875rem",
                                            cursor: "pointer",
                                            transition: "all 0.2s"
                                        }}
                                    >
                                        Done
                                    </button>
                                    <button
                                        onClick={handleApplySelection}
                                        disabled={selectedDesigns.length === 0}
                                        style={{
                                            background: selectedDesigns.length > 0 ? "linear-gradient(135deg, #000F45, #001a6e)" : "#e2e8f0",
                                            color: selectedDesigns.length > 0 ? "white" : "#64748b",
                                            border: "none",
                                            borderRadius: "1rem",
                                            padding: "0.75rem 1.5rem",
                                            fontWeight: "700",
                                            fontSize: "0.875rem",
                                            cursor: selectedDesigns.length > 0 ? "pointer" : "not-allowed",
                                            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                                            boxShadow: selectedDesigns.length > 0 ? "0 4px 12px rgba(14, 165, 233, 0.35)" : "none"
                                        }}
                                    >
                                        Apply Design
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>
    );

    return ReactDOM.createPortal(modalContent, document.body);
}

export default React.memo(DesignModal);
