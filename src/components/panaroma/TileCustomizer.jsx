import React, { useState, useMemo, useEffect } from "react";
import {
    Layers,
    Check,
    Sparkles,
    X,
    Palette,
    RefreshCw,
    Search,
    Wifi,
    ZoomIn,
    Eye,
    Info,
} from "lucide-react";
import { getTileThumbnailUrl } from "../../utils/tileTextureGenerator";
import { WALL_COLORS, WALL_COLOR_ID_MAP } from "../../utils/roomWalls";

/**
 * Robust Tile Thumbnail component.
 * Guaranteed to display a visual texture preview via remote image URL
 * or high-fidelity procedural canvas texture data URL.
 */
function TileThumbnailItem({ tile, onInspect, isSelected }) {
    const [imgError, setImgError] = useState(false);
    const fallbackDataUrl = useMemo(() => getTileThumbnailUrl(tile), [tile]);
    const tileImg = tile?.image || tile?.url || tile?.imageUrl;
    const primaryUrl = tileImg && !imgError ? tileImg : fallbackDataUrl;

    return (
        <div
            className="relative flex-shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs group/thumb"
            style={{ width: 64, height: 64, minWidth: 64, minHeight: 64 }}
        >
            {primaryUrl ? (
                <img
                    src={primaryUrl}
                    alt={tile.name}
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-110"
                    loading="lazy"
                />
            ) : (
                <div
                    className="w-full h-full flex flex-col items-center justify-center text-[9px] font-bold text-slate-700"
                    style={{ backgroundColor: tile.color || "#cbd5e1" }}
                >
                    <span>{tile.surfaceType === "wall" ? "WALL" : "FLOOR"}</span>
                    <span className="text-[8px] font-normal opacity-70">TILE</span>
                </div>
            )}

            {/* Surface Type Tag Overlay */}
            <span className="absolute bottom-1 left-1 px-1 py-0.2 text-[8px] font-bold rounded bg-black/60 text-white backdrop-blur-xs uppercase tracking-wider">
                {tile.surfaceType || "TILE"}
            </span>

            {/* Inspect Magnifier Icon on Hover */}
            {onInspect && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onInspect(tile);
                    }}
                    className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition-opacity"
                    title="Inspect Tile Texture"
                >
                    <ZoomIn className="w-4 h-4 drop-shadow-md" />
                </button>
            )}
        </div>
    );
}

export default function TileCustomizer({
    isOpen,
    onClose,
    floorTiles = null,
    wallTiles = null,
    isLoading = false,
    onRefresh = null,
    selectedSurfaceTarget = "floor",
    onSelectSurfaceTarget = null,
    selectedWall = "all",
    onSelectWall = null,
    selectedWallColor = "orange",
    onSelectWallColor = null,
    onLookAtWallColor = null,
    wallColorTiles = { left: null, orange: null, blue: null, green: null },
    wallColors = null,
    activeFloorTile,
    onSelectFloorTile,
    activeWallTile,
    onSelectWallTile,
    onClearWallTile = null,
}) {
    const [activeTab, setActiveTab] = useState(selectedSurfaceTarget || "floor"); // 'floor' | 'wall'
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [inspectedTile, setInspectedTile] = useState(null);

    const effectiveWallColors = useMemo(() => wallColors || WALL_COLORS, [wallColors]);

    // Synchronize activeTab when selectedSurfaceTarget prop updates
    useEffect(() => {
        if (selectedSurfaceTarget && (selectedSurfaceTarget === "floor" || selectedSurfaceTarget === "wall")) {
            setActiveTab(selectedSurfaceTarget);
        }
    }, [selectedSurfaceTarget]);

    // Use real visualizer API tiles passed from PanoramaRoomView
    const effectiveFloorTiles = useMemo(() => {
        if (floorTiles && Array.isArray(floorTiles)) return floorTiles;
        return [];
    }, [floorTiles]);

    const effectiveWallTiles = useMemo(() => {
        if (wallTiles && Array.isArray(wallTiles)) return wallTiles;
        return [];
    }, [wallTiles]);

    const currentList = activeTab === "floor" ? effectiveFloorTiles : effectiveWallTiles;

    const currentActiveWallTile = useMemo(() => {
        if (selectedWallColor === "all") {
            return activeWallTile || wallColorTiles?.left || wallColorTiles?.orange || wallColorTiles?.blue || wallColorTiles?.green || null;
        }
        return wallColorTiles?.[selectedWallColor] || null;
    }, [selectedWallColor, wallColorTiles, activeWallTile]);

    const currentActiveTile = activeTab === "floor" ? activeFloorTile : currentActiveWallTile;

    // Extract unique categories for current tab
    const categories = useMemo(() => {
        const set = new Set();
        currentList.forEach((t) => {
            if (t.category) set.add(t.category);
        });
        return ["all", ...Array.from(set)];
    }, [currentList]);

    // Filter list based on search and selected category
    const filteredList = useMemo(() => {
        return currentList.filter((tile) => {
            const matchesCategory =
                selectedCategory === "all" || tile.category === selectedCategory;
            const q = searchQuery.toLowerCase().trim();
            const matchesSearch =
                !q ||
                tile.name.toLowerCase().includes(q) ||
                (tile.category && tile.category.toLowerCase().includes(q)) ||
                (tile.finish && tile.finish.toLowerCase().includes(q)) ||
                (tile.size?.label && tile.size.label.toLowerCase().includes(q));

            return matchesCategory && matchesSearch;
        });
    }, [currentList, selectedCategory, searchQuery]);

    if (!isOpen) return null;

    return (
        <>
            <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
                <div className="w-full max-w-md h-full bg-white border-l border-slate-200 flex flex-col justify-between overflow-hidden shadow-2xl">
                    {/* Header */}
                    <div className="p-5 pb-3 border-b border-slate-200 bg-white">
                        <div className="flex items-center justify-between mb-3.5">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 shadow-xs">
                                    <Palette className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-base font-bold text-slate-900 leading-tight">
                                            Tile Visualizer Engine
                                        </h2>
                                        <span className="flex items-center gap-1 text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full">
                                            <Sparkles className="w-2.5 h-2.5" /> 60+ Finishes
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Live 360° Material Replacement & Visualizer
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                                {onRefresh && (
                                    <button
                                        onClick={onRefresh}
                                        disabled={isLoading}
                                        className={`p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all ${isLoading ? "animate-spin text-teal-600" : ""
                                            }`}
                                        title="Reset catalog filters"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                )}
                                <button
                                    onClick={onClose}
                                    className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors"
                                    title="Close drawer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* SURFACE SELECTION INDICATOR BANNER */}
                        <div className="mb-3 p-2.5 rounded-xl border flex items-center justify-between transition-all bg-gradient-to-r from-teal-50 via-emerald-50 to-teal-50 border-teal-200 shadow-xs">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
                                    {activeTab === "floor" ? "🏠" : "🧱"}
                                </div>
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-xs font-bold text-slate-900">
                                            Selecting: {activeTab === "floor" ? "Floor Surface" : "Wall Panels"}
                                        </span>
                                        <span className="text-[9px] bg-teal-600 text-white font-extrabold px-1.5 py-0.2 rounded-full uppercase tracking-wider">
                                            Live Target
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-slate-600">
                                        {activeTab === "floor"
                                            ? "Renders onto detected floor mask (blue region) in detect_floor_wall"
                                            : `Renders onto detected ${selectedWallColor === "all"
                                                ? "all room walls"
                                                : selectedWallColor === "orange"
                                                    ? "orange wall (sofa & alcove)"
                                                    : selectedWallColor === "green"
                                                        ? "green wall (foyer accent)"
                                                        : "sky-blue wall (TV wall)"
                                            } in detect_floor_wall`}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    const nextTab = activeTab === "floor" ? "wall" : "floor";
                                    setActiveTab(nextTab);
                                    if (onSelectSurfaceTarget) onSelectSurfaceTarget(nextTab);
                                }}
                                className="text-[10px] font-bold text-teal-800 bg-white hover:bg-teal-100 border border-teal-300 px-2.5 py-1.5 rounded-lg shadow-xs transition-colors whitespace-nowrap"
                            >
                                Switch to {activeTab === "floor" ? "Wall" : "Floor"} ⇄
                            </button>
                        </div>

                        {/* Surface Category Tabs */}
                        <div className="flex bg-slate-100 p-1 rounded-xl mb-3 border border-slate-200/80">
                            <button
                                onClick={() => {
                                    setActiveTab("floor");
                                    setSelectedCategory("all");
                                    if (onSelectSurfaceTarget) onSelectSurfaceTarget("floor");
                                }}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeTab === "floor"
                                    ? "bg-white text-slate-900 shadow-xs border border-slate-200"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                <span>🏠 Floor Tiles</span>
                                <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-semibold">
                                    {effectiveFloorTiles.length}
                                </span>
                            </button>
                            <button
                                onClick={() => {
                                    setActiveTab("wall");
                                    setSelectedCategory("all");
                                    if (onSelectSurfaceTarget) onSelectSurfaceTarget("wall");
                                }}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${activeTab === "wall"
                                    ? "bg-white text-slate-900 shadow-xs border border-slate-200"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                <span> Wall Panels</span>
                                <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-semibold">
                                    {effectiveWallTiles.length}
                                </span>
                            </button>
                        </div>

                        {/* Target Room Wall Color Selector (detect_floor_wall selective rendering) */}
                        {activeTab === "wall" && (
                            <div className="mb-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                                {/* <div className="flex items-center justify-between mb-2">
                                    <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                                        <span>Target Wall ({selectedWallColor === "all" ? "All Walls" : (effectiveWallColors.find(w => w.id === selectedWallColor)?.shortName || selectedWallColor)})</span>
                                    </span>
                                </div> */}
                                <div className="grid grid-cols-5 gap-1.5">
                                    {/* <button
                                        type="button"
                                        onClick={() => {
                                            if (onSelectWallColor) onSelectWallColor("all");
                                        }}
                                        className={`py-2 px-1 rounded-xl text-[10px] font-bold transition-all text-center flex flex-col items-center justify-center gap-1 ${selectedWallColor === "all"
                                            ? "bg-teal-600 text-white shadow-xs"
                                            : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                                            }`}
                                        title="Render tile across all wall colors in detect_floor_wall"
                                    >
                                        <span className="text-sm">🌐</span>
                                        <span className="truncate w-full text-[10px]">All Walls</span>
                                    </button> */}
                                    {effectiveWallColors.map((wall) => {
                                        const hasTile = !!wallColorTiles?.[wall.id];
                                        return (
                                            <button
                                                key={wall.id}
                                                type="button"
                                                onClick={() => {
                                                    if (onSelectWallColor) onSelectWallColor(wall.id);
                                                    if (onLookAtWallColor) onLookAtWallColor(wall.id);
                                                }}
                                                className={`relative py-2 px-1 rounded-xl text-[10px] font-bold transition-all text-center flex flex-col items-center justify-center gap-1 ${selectedWallColor === wall.id
                                                    ? "bg-teal-600 text-white shadow-xs ring-2 ring-teal-600/30"
                                                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                                                    }`}
                                                title={`${wall.name}: ${wall.description}`}
                                            >
                                                <span className="text-sm">{wall.icon}</span>
                                                <span className="truncate w-full text-[10px]">{wall.shortName}</span>
                                                {hasTile && (
                                                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-teal-400 border border-white" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Search Bar */}
                        <div className="relative mb-2">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                placeholder={`Search ${activeTab === "floor" ? "floor tiles" : "wall tiles"} by name, finish, size...`}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:bg-white transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>

                        {/* Category Filter Pills */}
                        {categories.length > 2 && (
                            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => setSelectedCategory(cat)}
                                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg capitalize whitespace-nowrap transition-all ${selectedCategory === cat
                                            ? "bg-teal-600 text-white shadow-xs"
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                            }`}
                                    >
                                        {cat === "all" ? "All Categories" : cat}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ACTIVE SURFACE PREVIEW BANNER */}
                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                            <span>Active {activeTab === "floor" ? "Floor" : "Wall"} Surface Preview</span>
                            {currentActiveTile ? (
                                <span className="flex items-center gap-1 text-emerald-600 font-bold normal-case text-[10px]">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    Applied to Scene
                                </span>
                            ) : (
                                <span className="text-slate-400 normal-case text-[10px]">
                                    Original Room Capture
                                </span>
                            )}
                        </div>

                        {currentActiveTile ? (
                            <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-teal-200 shadow-xs">
                                <div
                                    className="relative rounded-lg overflow-hidden border border-slate-200 flex-shrink-0 cursor-pointer shadow-inner"
                                    style={{ width: 56, height: 56 }}
                                    onClick={() => setInspectedTile(currentActiveTile)}
                                    title="Click to view full preview"
                                >
                                    <img
                                        src={currentActiveTile.url || currentActiveTile.image || currentActiveTile.imageUrl || getTileThumbnailUrl(currentActiveTile)}
                                        alt={currentActiveTile.name}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            const fb = getTileThumbnailUrl(currentActiveTile);
                                            if (fb && e.target.src !== fb) e.target.src = fb;
                                        }}
                                    />
                                    <div className="absolute inset-0 bg-black/20 hover:bg-black/40 flex items-center justify-center transition-colors">
                                        <ZoomIn className="w-3.5 h-3.5 text-white" />
                                    </div>
                                </div>

                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-slate-900 text-xs truncate">
                                        {currentActiveTile.name}
                                    </h4>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {currentActiveTile.size?.label || currentActiveTile.sizeLabel} •{" "}
                                        {currentActiveTile.finish}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setInspectedTile(currentActiveTile)}
                                            className="text-[10px] text-teal-700 font-bold hover:underline flex items-center gap-0.5"
                                        >
                                            <Eye className="w-3 h-3" /> Inspect Texture
                                        </button>
                                        <span className="text-slate-300">•</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                activeTab === "floor"
                                                    ? onSelectFloorTile(null)
                                                    : onSelectWallTile(null)
                                            }
                                            className="text-[10px] text-red-600 hover:text-red-700 font-medium hover:underline"
                                        >
                                            Remove Overlay
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200">
                                <div
                                    className="rounded-lg border border-dashed border-slate-300 flex items-center justify-center bg-slate-50 text-slate-400 flex-shrink-0"
                                    style={{ width: 56, height: 56 }}
                                >
                                    <Sparkles className="w-5 h-5 text-teal-600" />
                                </div>
                                <div className="flex-1 text-xs text-slate-500">
                                    <p className="font-semibold text-slate-700">Original Architectural Surface</p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        Click any tile below to preview and apply it in real-time.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Scrollable Tile Selection List */}
                    <div className="flex-1 overflow-y-auto p-5 space-y-3">
                        {isLoading && currentList.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                                <RefreshCw className="w-7 h-7 animate-spin text-teal-600 mb-2" />
                                <p className="text-xs font-semibold text-slate-600">
                                    Loading tile catalog & previews...
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Reset to Original Architectural Surface Option */}
                                <div
                                    onClick={() =>
                                        activeTab === "floor"
                                            ? onSelectFloorTile(null)
                                            : onSelectWallTile(null)
                                    }
                                    className={`group p-3 rounded-2xl cursor-pointer border transition-all ${(activeTab === "floor" && !activeFloorTile) ||
                                        (activeTab === "wall" && !currentActiveWallTile)
                                        ? "bg-teal-50/80 border-2 border-teal-600 shadow-xs"
                                        : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="rounded-xl border border-dashed border-slate-400 flex-shrink-0 flex items-center justify-center bg-slate-50 text-slate-500 shadow-inner"
                                            style={{ width: 64, height: 64, minWidth: 64, minHeight: 64 }}
                                        >
                                            <Sparkles className="w-6 h-6 text-teal-600" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-bold text-slate-900 text-xs">
                                                    Original {activeTab === "floor" ? "Floor" : "Wall"} (No Tiles)
                                                </h4>
                                                {((activeTab === "floor" && !activeFloorTile) ||
                                                    (activeTab === "wall" && !activeWallTile)) && (
                                                        <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center flex-shrink-0">
                                                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                                                        </span>
                                                    )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Render pure 360° architectural capture without tile overlay
                                            </p>

                                            {/* Explicit Reset Surface Buttons */}
                                            <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-100">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectFloorTile(null);
                                                    }}
                                                    className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${!activeFloorTile
                                                        ? "bg-slate-800 text-white"
                                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                        }`}
                                                >
                                                    <span> Original Floor</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectWallTile(null);
                                                    }}
                                                    className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${!activeWallTile
                                                        ? "bg-slate-800 text-white"
                                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                        }`}
                                                >
                                                    <span>Original Wall</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Render Tile List with Guaranteed Previews */}
                                {filteredList.map((tile) => {
                                    const isSelected =
                                        activeTab === "floor"
                                            ? activeFloorTile?.id === tile.id || activeFloorTile?._id === tile._id
                                            : currentActiveWallTile?.id === tile.id || currentActiveWallTile?._id === tile._id;

                                    const sizeLabel =
                                        tile.size?.label ||
                                        tile.sizeLabel ||
                                        (typeof tile.size === "string"
                                            ? tile.size
                                            : `${tile.size?.width || 600} x ${tile.size?.height || 600} ${tile.size?.unit || "MM"}`);

                                    return (
                                        <div
                                            key={tile.id || tile._id}
                                            onClick={() =>
                                                activeTab === "floor"
                                                    ? onSelectFloorTile(tile)
                                                    : onSelectWallTile(tile)
                                            }
                                            className={`group p-3 rounded-2xl cursor-pointer border transition-all ${isSelected
                                                ? "bg-teal-50/80 border-2 border-teal-600 shadow-xs"
                                                : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                {/* Tile Preview Thumbnail */}
                                                <TileThumbnailItem
                                                    tile={tile}
                                                    isSelected={isSelected}
                                                    onInspect={(t) => setInspectedTile(t)}
                                                />

                                                {/* Tile Details */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <h4 className="font-bold text-slate-900 text-xs truncate">
                                                            {tile.name}
                                                        </h4>
                                                        {isSelected && (
                                                            <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center flex-shrink-0">
                                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                                            </span>
                                                        )}
                                                    </div>

                                                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                        {tile.category} • {sizeLabel}
                                                    </p>

                                                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                                        {tile.finish && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 font-medium">
                                                                {tile.finish}
                                                            </span>
                                                        )}
                                                        {tile.pattern && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 font-medium">
                                                                {tile.pattern}
                                                            </span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setInspectedTile(tile);
                                                            }}
                                                            className="ml-auto text-[10px] text-teal-700 font-semibold opacity-0 group-hover:opacity-100 transition-opacity hover:underline"
                                                        >
                                                            Inspect →
                                                        </button>
                                                    </div>

                                                    {/* Surface Application Actions & Live Status Indicators */}
                                                    <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSelectFloorTile(tile);
                                                                if (onSelectSurfaceTarget) onSelectSurfaceTarget("floor");
                                                            }}
                                                            className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${activeFloorTile?.id === tile.id || activeFloorTile?._id === tile._id
                                                                ? "bg-teal-600 text-white shadow-xs ring-1 ring-teal-400"
                                                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                                                }`}
                                                            title="Render this tile on the floor surface (detected green mask)"
                                                        >
                                                            <span>🏠</span>
                                                            <span>
                                                                {activeFloorTile?.id === tile.id || activeFloorTile?._id === tile._id
                                                                    ? "On Floor ✓"
                                                                    : "Apply to Floor"}
                                                            </span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSelectWallTile(tile);
                                                                if (onSelectSurfaceTarget) onSelectSurfaceTarget("wall");
                                                            }}
                                                            className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${activeWallTile?.id === tile.id || activeWallTile?._id === tile._id
                                                                ? "bg-teal-600 text-white shadow-xs ring-1 ring-teal-400"
                                                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                                                }`}
                                                            title="Render this tile on the accent wall panel"
                                                        >
                                                            <span>🧱</span>
                                                            <span>
                                                                {activeWallTile?.id === tile.id || activeWallTile?._id === tile._id
                                                                    ? "On Wall ✓"
                                                                    : "Apply to Wall"}
                                                            </span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {filteredList.length === 0 && (
                                    <div className="py-10 text-center text-slate-400">
                                        <p className="text-xs">No tiles found matching your search</p>
                                        <button
                                            onClick={() => {
                                                setSearchQuery("");
                                                setSelectedCategory("all");
                                            }}
                                            className="mt-2 text-xs text-teal-600 font-semibold hover:underline"
                                        >
                                            Clear filters
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold text-xs border-none flex items-center justify-center gap-2 transition-colors shadow-xs"
                        >
                            <span>Apply & Return to 360° Scene</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* FULL TILE TEXTURE INSPECTION LIGHTBOX MODAL */}
            {inspectedTile && (
                <div
                    className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn"
                    onClick={() => setInspectedTile(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="p-4 px-6 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-slate-900 text-base">{inspectedTile.name}</h3>
                                <p className="text-xs text-slate-500">
                                    {inspectedTile.category} • {inspectedTile.surfaceType?.toUpperCase()} FINISH
                                </p>
                            </div>
                            <button
                                onClick={() => setInspectedTile(null)}
                                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Large Texture Preview with 2x2 Repeat Simulation */}
                        <div className="p-6 bg-slate-50">
                            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                                <span>Texture & Joint Simulation (2x2 Repeat)</span>
                                <span className="text-[10px] text-teal-700 font-semibold">
                                    {inspectedTile.size?.label || inspectedTile.sizeLabel}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 p-2 bg-slate-200 rounded-2xl shadow-inner max-w-sm mx-auto">
                                {[0, 1, 2, 3].map((idx) => (
                                    <div
                                        key={idx}
                                        className="aspect-square rounded-xl overflow-hidden bg-white shadow-xs"
                                    >
                                        <img
                                            src={inspectedTile.url || inspectedTile.image || inspectedTile.imageUrl || getTileThumbnailUrl(inspectedTile)}
                                            alt={`${inspectedTile.name} swatch ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                const fb = getTileThumbnailUrl(inspectedTile);
                                                if (fb && e.target.src !== fb) e.target.src = fb;
                                            }}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Specifications Details */}
                        <div className="p-6 space-y-3 bg-white">
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-400 block text-[10px]">DIMENSIONS</span>
                                    <span className="font-bold text-slate-800">
                                        {inspectedTile.size?.label || inspectedTile.sizeLabel}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-400 block text-[10px]">SURFACE FINISH</span>
                                    <span className="font-bold text-slate-800">{inspectedTile.finish}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-400 block text-[10px]">PATTERN</span>
                                    <span className="font-bold text-slate-800">{inspectedTile.pattern}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-400 block text-[10px]">SURFACE TARGET</span>
                                    <span className="font-bold text-teal-700 capitalize">
                                        {inspectedTile.surfaceType} Surface
                                    </span>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="pt-2 flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (inspectedTile.surfaceType === "wall") {
                                            onSelectWallTile(inspectedTile);
                                        } else {
                                            onSelectFloorTile(inspectedTile);
                                        }
                                        setInspectedTile(null);
                                    }}
                                    className="flex-1 bg-teal-600 hover:bg-teal-700 text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                                >
                                    <Check className="w-4 h-4 stroke-[3]" />
                                    <span>
                                        Apply this {inspectedTile.surfaceType === "wall" ? "Wall" : "Floor"} Tile
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setInspectedTile(null)}
                                    className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
