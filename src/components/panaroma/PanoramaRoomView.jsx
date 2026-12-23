import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Link, useSearchParams, useLocation, useNavigate } from "react-router-dom";
import {
    RotateCw,
    Camera,
    ZoomIn,
    ZoomOut,
    RotateCcw,
    // Layers,
    Check,
    SlidersHorizontal,
    Grid,
    X,
    Upload,
    Search,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Download,
    Filter,
    Heart,
    Paintbrush,
    Box,
    Sparkles,
    ArrowRight,
    Eye,
    Play,
    Pause,
    Repeat,
    Waves,
    Compass,
    Sliders,
    Maximize2,
} from "lucide-react";
import PanoramaViewer from "./PanoramaViewer";
import { LIGHTING_PRESETS } from "./LightingMoodSelector";
import { WALL_COLORS } from "../../utils/roomWalls";
import { ROOMS_360, get360RoomById } from "../../data/rooms360Data";
import {
    getVisualizerTiles,
    tilesApi,
    uploadVisualizerTile,
    deleteVisualizerTile,
} from "../../services/api";
import { filterVisualizerTilesForUser } from "../../utils/tileVisibility";
import { useAppSelector } from "../../store/hooks";
import { useApp } from "../../context/AppContext";
import { getTileThumbnailUrl } from "../../utils/tileTextureGenerator";
import { toastSuccess, toastError } from "../../utils/toast";

export const ROTATION_STYLES = [
    {
        id: "orbit",
        name: "360° Orbit",
        badge: "Classic",
        description: "Continuous horizontal turntable orbit around the room",
        icon: RotateCw,
        color: "#38bdf8",
    },
    {
        id: "wide",
        name: "Full Zoom-Out Orbit",
        badge: "Ultra-Wide",
        description: "Expands camera to full wide-angle view and rotates 360°",
        icon: Maximize2,
        color: "#a855f7",
    },
    {
        id: "wave",
        name: "Cinematic Wave",
        badge: "Dynamic",
        description: "360° horizontal pan with gentle vertical tilt undulation",
        icon: Waves,
        color: "#06b6d4",
    },
    {
        id: "pendulum",
        name: "Ping-Pong Swing",
        badge: "Focused",
        description: "Smooth back-and-forth panoramic sweep across focal area",
        icon: Repeat,
        color: "#818cf8",
    },
    {
        id: "tour",
        name: "Architectural Tour",
        badge: "Showcase",
        description: "Smooth glide & pause at key viewing angles to inspect tiles",
        icon: Compass,
        color: "#f59e0b",
    },
    {
        id: "spiral",
        name: "Floor-Ceiling Scan",
        badge: "Inspection",
        description: "Helical sweep inspecting floor and wall tiles",
        icon: SlidersHorizontal,
        color: "#10b981",
    },
];

export const ROTATION_SPEEDS = [
    { value: 0.5, label: "0.5x", desc: "Slow" },
    { value: 1.0, label: "1.0x", desc: "Normal" },
    { value: 1.8, label: "1.8x", desc: "Fast" },
];

const LAYOUT_PRESETS = [
    {
        id: "stack",
        label: "Stack (50-50)",
        bg: "linear-gradient(to top, #6b7280 50%, #4b5563 50%)",
    },
    {
        id: "row",
        label: "Column to Row",
        bg: "repeating-linear-gradient(#6b7280 0 10px,#4b5563 10px 20px)",
    },
    {
        id: "column",
        label: "Row to Column",
        bg: "repeating-linear-gradient(90deg,#6b7280 0 10px,#4b5563 10px 20px)",
    },
    {
        id: "straight",
        label: "Straight",
        bg: "linear-gradient(135deg,#6b7280 25%,#4b5563 25%,#4b5563 50%,#6b7280 50%,#6b7280 75%,#4b5563 75%)",
    },
    {
        id: "brick",
        label: "Brick",
        bg: "repeating-linear-gradient(0deg,#4b5563 0 12px,#6b7280 12px 24px), repeating-linear-gradient(90deg,#0000 0 16px,#52525b 16px 18px)",
    },
    {
        id: "grid",
        label: "Grid",
        bg: "linear-gradient(#4b5563 2px,transparent 2px),linear-gradient(90deg,#4b5563 2px,transparent 2px)",
        bgSize: "16px 16px",
    },
];

// const GROUT_PRESET_COLORS = [
//     "#ffffff",
//     "#cbd5e1",
//     "#334155",
//     "#3f3f46",
//     "#a3a3a3",
//     "#8d8d8d",
//     "#6b7280",
//     "#6b6767",
//     "#57534e",
//     "#6b463b",
//     "#b48a80",
//     "#b8b49b",
//     "#d4d4d8",
//     "#cabfae",
//     "#8c8c7d",
//     "#9a9a90",
//     "#b0b0b0",
//     "#beb9b6",
//     "#d4d1cc",
//     "#a88f6d",
//     "#b89b74",
// ];

// const PAINT_PRESET_COLORS = [
//     "#1f2933",
//     "#4b5563",
//     "#6b7280",
//     "#9ca3af",
//     "#111827",
//     "#374151",
//     "#9b5d4a",
//     "#b08c7a",
//     "#f3f4f6",
//     "#e5e7eb",
//     "#d4d4d4",
//     "#cbd5f5",
//     "#e5d5c3",
//     "#d6c3a5",
//     "#a8a29e",
//     "#9ca38f",
//     "#e7e5e4",
// ];

// const TILE_PATTERNS = [
//     { id: "grid", label: "Straight Grid", icon: "▦" },
//     { id: "staggered", label: "Running Bond", icon: "▤" },
//     { id: "diagonal", label: "Diagonal (45°)", icon: "❖" },
//     { id: "herringbone", label: "Herringbone", icon: "☵" },
// ];

export default function PanoramaRoomView() {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const initialRoomParam = searchParams.get("room") || null;

    const [hasOuterLayout, setHasOuterLayout] = useState(false);

    useEffect(() => {
        const header = document.querySelector(".global-header");
        const mainInner = document.querySelector(".main-content-inner");
        setHasOuterLayout(Boolean(header || mainInner));
    }, []);

    const isInsideLayout = hasOuterLayout || location.pathname.startsWith("/visualizer") || location.pathname.startsWith("/dashboard");

    const [windowWidth, setWindowWidth] = useState(
        typeof window !== "undefined" ? window.innerWidth : 1200
    );

    useEffect(() => {
        const handleResize = () => setWindowWidth(window.innerWidth);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const isTabletOrMobile = windowWidth < 1024;

    const { settings } = useApp();
    const isDark = (settings?.theme || "dark") === "dark";

    const authUser = useAppSelector((state) => state.auth?.user);
    const isSuperAdmin = authUser?.role === "superAdmin";
    const isAdmin = authUser?.role === "admin";
    const canDeleteTiles = isSuperAdmin || isAdmin;
    const canUploadTiles = isSuperAdmin || isAdmin || authUser?.role === "executive" || authUser?.role === "user";

    // Selected 360 Room State - null initially so spaces gallery displays before 3D
    const [selectedRoomId, setSelectedRoomId] = useState(initialRoomParam);
    const [isRoomsModalOpen, setIsRoomsModalOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    // Force 360 canvas resize recalculation when sidebar collapses or expands
    useEffect(() => {
        const timer = setTimeout(() => {
            window.dispatchEvent(new Event("resize"));
        }, 280);
        return () => clearTimeout(timer);
    }, [isSidebarOpen]);

    // Spaces Gallery filters
    const [spacesCategoryFilter, setSpacesCategoryFilter] = useState("all");
    const [spacesSearch, setSpacesSearch] = useState("");

    const currentRoom = selectedRoomId ? get360RoomById(selectedRoomId) : null;
    const panoramaUrl = currentRoom?.panoramaUrl || "/panaroma/living_room/living_1";

    // Customization State - Persisted across rooms & sessions so selected tiles remain!
    const [activeFloorTile, setActiveFloorTile] = useState(() => {
        try {
            const saved = sessionStorage.getItem("tv_3d_active_floor_tile");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [activeWallTile, setActiveWallTile] = useState(() => {
        try {
            const saved = sessionStorage.getItem("tv_3d_active_wall_tile");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [wallColorTiles, setWallColorTiles] = useState(() => {
        try {
            const saved = sessionStorage.getItem("tv_3d_wall_color_tiles");
            return saved ? JSON.parse(saved) : {
                left: null,
                orange: null,
                blue: null,
                green: null,
            };
        } catch {
            return {
                left: null,
                orange: null,
                blue: null,
                green: null,
            };
        }
    });

    useEffect(() => {
        try {
            if (activeFloorTile) {
                sessionStorage.setItem("tv_3d_active_floor_tile", JSON.stringify(activeFloorTile));
            } else {
                sessionStorage.removeItem("tv_3d_active_floor_tile");
            }
        } catch (_) { }
    }, [activeFloorTile]);

    useEffect(() => {
        try {
            if (activeWallTile) {
                sessionStorage.setItem("tv_3d_active_wall_tile", JSON.stringify(activeWallTile));
            } else {
                sessionStorage.removeItem("tv_3d_active_wall_tile");
            }
        } catch (_) { }
    }, [activeWallTile]);

    useEffect(() => {
        try {
            if (wallColorTiles) {
                sessionStorage.setItem("tv_3d_wall_color_tiles", JSON.stringify(wallColorTiles));
            } else {
                sessionStorage.removeItem("tv_3d_wall_color_tiles");
            }
        } catch (_) { }
    }, [wallColorTiles]);

    const [selectedWall, setSelectedWall] = useState("all");
    const [selectedWallColor, setSelectedWallColor] = useState("all");
    const [surfaceTarget, setSurfaceTarget] = useState("wall"); // 'wall' | 'floor'

    // Current tile targeted on the active wall selection
    const currentTargetWallTile = useMemo(() => {
        if (selectedWallColor && selectedWallColor !== "all") {
            return wallColorTiles?.[selectedWallColor] || null;
        }
        return activeWallTile || null;
    }, [selectedWallColor, wallColorTiles, activeWallTile]);

    // Keep activeWallTile synced to the currently selected wall when switching target walls
    useEffect(() => {
        if (selectedWallColor && selectedWallColor !== "all") {
            const tileForThisWall = wallColorTiles?.[selectedWallColor] || null;
            setActiveWallTile(tileForThisWall);
        }
    }, [selectedWallColor]);

    // Sidebar UI State (desktop)
    const [sideTab, setSideTab] = useState("design"); // 'design' | 'paint' | 'layout' | 'grout' | 'product'
    const [isCompareMode, setIsCompareMode] = useState(false);
    const [sizeFilter, setSizeFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

    // Mobile / tablet UI State
    const [mobilePanel, setMobilePanel] = useState(null); // null | 'wall' | 'filter' | 'grout' | 'layout' | 'paint'
    const [favoriteIds, setFavoriteIds] = useState({});

    // Upload modal state
    const [uploadFile, setUploadFile] = useState(null);
    const [uploadName, setUploadName] = useState("");
    const [uploadSurfaceType, setUploadSurfaceType] = useState("wall");
    const [uploadSizeKey, setUploadSizeKey] = useState("300 x 450 mm");
    const [isUploading, setIsUploading] = useState(false);

    // Grout & Pattern
    const [tilePattern, setTilePattern] = useState("grid");
    const [groutColor, setGroutColor] = useState("white");
    const [groutWidth, setGroutWidth] = useState(2);

    // Lighting Mood State
    const [activeLightingPreset, setActiveLightingPreset] = useState("daylight");
    const [customExposure, setCustomExposure] = useState(1.0);
    const [lightingColor, setLightingColor] = useState([1.0, 1.0, 1.0]);
    const [envLightIntensity, setEnvLightIntensity] = useState(1.0);
    const [envLightColor, setEnvLightColor] = useState([1.0, 1.0, 1.0]);
    const [roomLightIntensity, setRoomLightIntensity] = useState(1.0);
    const [roomLightColor, setRoomLightColor] = useState([1.0, 1.0, 1.0]);

    // Viewer Interaction
    const [autoRotate, setAutoRotate] = useState(false);
    const [autoRotateStyle, setAutoRotateStyle] = useState("orbit");
    const [autoRotateSpeed, setAutoRotateSpeed] = useState(1.0);
    const [autoRotateDirection, setAutoRotateDirection] = useState(1);
    const [isRotateMenuOpen, setIsRotateMenuOpen] = useState(false);
    const viewerApiRef = useRef(null);

    const activeStyleObj = useMemo(() => {
        return ROTATION_STYLES.find((s) => s.id === autoRotateStyle) || ROTATION_STYLES[0];
    }, [autoRotateStyle]);

    // Ensure window is at top on mount
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    // Synchronize query param with selected room (only triggers on actual URL searchParams navigation/back/forward)
    useEffect(() => {
        const roomParam = searchParams.get("room") || null;
        setSelectedRoomId((prev) => (prev !== roomParam ? roomParam : prev));
    }, [searchParams]);

    // Filter displayed rooms in spaces gallery
    const displayedRooms = useMemo(() => {
        return ROOMS_360.filter((room) => {
            if (spacesCategoryFilter === "living_room" && room.category !== "living_room") return false;
            if (spacesCategoryFilter === "bedroom" && room.category !== "bedroom") return false;
            if (spacesCategoryFilter === "bathroom" && room.category !== "bathroom") return false;
            if (spacesCategoryFilter === "outdoor" && room.category !== "outdoor") return false;
            if (spacesCategoryFilter === "kitchen" && room.category !== "kitchen") return false;
            if (spacesCategoryFilter === "atlas" && !room.isAtlas) return false;
            if (spacesSearch.trim()) {
                const q = spacesSearch.toLowerCase().trim();
                const matchName = (room.name || "").toLowerCase().includes(q);
                const matchSub = (room.subtitle || "").toLowerCase().includes(q);
                const matchDesc = (room.description || "").toLowerCase().includes(q);
                if (!matchName && !matchSub && !matchDesc) return false;
            }
            return true;
        });
    }, [spacesCategoryFilter, spacesSearch]);

    // Real Visualizer Tiles API Integration
    const [tilesList, setTilesList] = useState([]);
    const [isLoadingTiles, setIsLoadingTiles] = useState(false);

    const fetchTiles = useCallback(async () => {
        setIsLoadingTiles(true);
        try {
            let items = [];
            try {
                items = await getVisualizerTiles();
            } catch (e1) {
                console.warn("getVisualizerTiles failed, falling back to tilesApi.getAll():", e1);
                try {
                    items = await tilesApi.getAll();
                } catch (e2) {
                    console.error("Failed to fetch tiles from API:", e2);
                }
            }

            const rawList = Array.isArray(items) ? items : (items?.data || items?.tiles || []);
            const visible = filterVisualizerTilesForUser(rawList, authUser);
            const normalized = visible.map((tile) => {
                const rawId = tile._id || tile.id || tile.key || tile.name || tile.url;
                const tileUrl = tile.url || tile.image || tile.imageUrl || "";
                const width = Number(tile.size?.width || tile.dimensions?.width) || 600;
                const height = Number(tile.size?.height || tile.dimensions?.height) || 600;
                const unit = tile.size?.unit || tile.dimensions?.unit || "mm";
                const surfaceType = tile.surfaceType || "both";
                return {
                    _id: rawId,
                    id: rawId,
                    name: tile.name || "Tile",
                    image: tileUrl,
                    url: tileUrl,
                    imageUrl: tileUrl,
                    size: { width, height, unit },
                    dimensions: { width, height, unit },
                    sizeLabel: tile.sizeLabel || tile.size?.label || `${width} x ${height} ${unit.toUpperCase()}`,
                    surfaceType: surfaceType,
                    category: tile.category || "general",
                    finish: tile.finish || "polished",
                    color: tile.color || "#e2e8f0",
                    canDelete: tile.canDelete ?? canDeleteTiles,
                    ...tile,
                };
            });
            setTilesList(normalized);
        } catch (err) {
            console.error("Error loading visualizer tiles:", err);
        } finally {
            setIsLoadingTiles(false);
        }
    }, [authUser, canDeleteTiles]);

    useEffect(() => {
        fetchTiles();
    }, [fetchTiles]);

    // Partition tiles by surface
    const floorTiles = useMemo(() => {
        return tilesList.filter((t) => {
            const st = String(t.surfaceType || "both").toLowerCase();
            return st === "floor" || st === "both" || st === "all";
        });
    }, [tilesList]);

    const wallTiles = useMemo(() => {
        return tilesList.filter((t) => {
            const st = String(t.surfaceType || "both").toLowerCase();
            return st === "wall" || st === "both" || st === "all";
        });
    }, [tilesList]);

    const currentSurfaceTiles = surfaceTarget === "wall" ? wallTiles : floorTiles;

    // Extract unique sizes for dropdown filter
    const uniqueSizes = useMemo(() => {
        const set = new Set();
        currentSurfaceTiles.forEach((t) => {
            if (t.sizeLabel) set.add(t.sizeLabel);
            else if (t.dimensions?.width && t.dimensions?.height) {
                set.add(`${t.dimensions.width} x ${t.dimensions.height} MM`);
            }
        });
        return Array.from(set);
    }, [currentSurfaceTiles]);

    // Filter tiles by size dropdown & search input
    const filteredTiles = useMemo(() => {
        return currentSurfaceTiles.filter((tile) => {
            if (sizeFilter !== "all") {
                const label = (tile.sizeLabel || `${tile.dimensions?.width} x ${tile.dimensions?.height} MM`).toLowerCase();
                const target = sizeFilter.toLowerCase();
                if (label !== target && !label.includes(target)) {
                    return false;
                }
            }
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const nameMatch = (tile.name || "").toLowerCase().includes(q);
                const catMatch = (tile.category || "").toLowerCase().includes(q);
                const finishMatch = (tile.finish || "").toLowerCase().includes(q);
                const sizeMatch = (tile.sizeLabel || "").toLowerCase().includes(q);
                if (!nameMatch && !catMatch && !finishMatch && !sizeMatch) return false;
            }
            return true;
        });
    }, [currentSurfaceTiles, sizeFilter, searchQuery]);

    // Handle Room Selection - Do NOT wipe tiles so selected customizations remain!
    const handleSelect360Room = useCallback((roomOrId) => {
        const roomId = typeof roomOrId === "string" ? roomOrId : roomOrId?.id;
        if (!roomId) return;
        setSelectedRoomId(roomId);
        setSearchParams({ room: roomId });
        setIsRoomsModalOpen(false);
        if (viewerApiRef.current) {
            viewerApiRef.current.resetView();
        }
    }, [setSearchParams]);

    // Return from 3D space back to the Panorama Spaces Listed Page
    const handleBackToSpaces = useCallback(() => {
        setSelectedRoomId(null);
        setSearchParams({});
    }, [setSearchParams]);

    // Camera orient toward specific wall
    const handleLookAtWall = useCallback((wallIdOrColor) => {
        if (!viewerApiRef.current) return;
        const colorTarget = (currentRoom?.wallColors || WALL_COLORS).find(
            (w) => w.id === wallIdOrColor || w.colorId === wallIdOrColor
        );
        if (colorTarget) {
            viewerApiRef.current.lookAt(colorTarget.lon, colorTarget.lat);
            return;
        }

        const wallAngles = {
            tv: { lon: 80, lat: 2 },
            sofa: { lon: -90, lat: -2 },
            window: { lon: 0, lat: 2 },
            entrance: { lon: 175, lat: -2 },
        };
        if (wallAngles[wallIdOrColor]) {
            viewerApiRef.current.lookAt(wallAngles[wallIdOrColor].lon, wallAngles[wallIdOrColor].lat);
        }
    }, [currentRoom]);

    // Handle Wall Tile selection
    const handleSelectWallTile = useCallback(
        (tile) => {
            if (!tile) {
                if (selectedWallColor && selectedWallColor !== "all") {
                    setWallColorTiles((prev) => ({
                        ...prev,
                        [selectedWallColor]: null,
                    }));
                } else {
                    setWallColorTiles({
                        left: null,
                        orange: null,
                        blue: null,
                        green: null,
                    });
                }
                setActiveWallTile(null);
                return;
            }

            // Clicking the tile already applied to this specific wall toggles it off
            const isSameTile = selectedWallColor && selectedWallColor !== "all"
                ? (wallColorTiles?.[selectedWallColor]?._id === tile._id || wallColorTiles?.[selectedWallColor]?.id === tile.id)
                : (activeWallTile?._id === tile._id || activeWallTile?.id === tile.id);

            const nextTile = isSameTile ? null : tile;

            setActiveWallTile(nextTile);
            if (selectedWallColor && selectedWallColor !== "all") {
                setWallColorTiles((prev) => ({
                    ...prev,
                    [selectedWallColor]: nextTile,
                }));
            } else {
                setWallColorTiles({
                    left: nextTile,
                    orange: nextTile,
                    blue: nextTile,
                    green: nextTile,
                });
            }
        },
        [selectedWallColor, wallColorTiles, activeWallTile]
    );

    // Apply Tile to Current Active Surface
    const handleSelectTile = useCallback(
        (tile) => {
            if (surfaceTarget === "wall") {
                handleSelectWallTile(tile);
            } else {
                const isSameFloor = activeFloorTile && (activeFloorTile._id === tile._id || activeFloorTile.id === tile.id);
                setActiveFloorTile(isSameFloor ? null : tile);
            }
        },
        [surfaceTarget, handleSelectWallTile, activeFloorTile]
    );

    // Delete a tile
    const handleDeleteTile = useCallback(
        async (tile, e) => {
            if (e) e.stopPropagation();
            const id = tile._id || tile.id;
            if (!id) return;
            if (!window.confirm(`Are you sure you want to delete "${tile.name}"?`)) return;
            try {
                await deleteVisualizerTile(id);
                toastSuccess("Tile deleted successfully");
                if (activeFloorTile?.id === id || activeFloorTile?._id === id) setActiveFloorTile(null);
                if (activeWallTile?.id === id || activeWallTile?._id === id) setActiveWallTile(null);
                fetchTiles();
            } catch (err) {
                toastError(err, "Failed to delete tile");
            }
        },
        [activeFloorTile, activeWallTile, fetchTiles]
    );

    // Handle Custom Tile Upload
    const handleUploadTileSubmit = useCallback(async (e) => {
        e.preventDefault();
        if (!uploadFile) {
            toastError(null, "Please select an image file");
            return;
        }
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append("tile", uploadFile);
            formData.append("name", uploadName || uploadFile.name.replace(/\.[^.]+$/, ""));
            formData.append("surfaceType", uploadSurfaceType);
            formData.append("category", "user");

            let w = 600, h = 600;
            if (uploadSizeKey.includes("300") && uploadSizeKey.includes("450")) {
                w = 300; h = 450;
            } else if (uploadSizeKey.includes("600") && uploadSizeKey.includes("1200")) {
                w = 600; h = 1200;
            } else if (uploadSizeKey.includes("800") && uploadSizeKey.includes("1600")) {
                w = 800; h = 1600;
            }
            formData.append("width", String(w));
            formData.append("height", String(h));
            formData.append("unit", "mm");

            await uploadVisualizerTile(formData);
            toastSuccess("Tile uploaded successfully!");
            setIsUploadModalOpen(false);
            setUploadFile(null);
            setUploadName("");
            await fetchTiles();
        } catch (err) {
            toastError(err, "Failed to upload tile");
        } finally {
            setIsUploading(false);
        }
    }, [uploadFile, uploadName, uploadSurfaceType, uploadSizeKey, fetchTiles]);

    // Apply lighting preset
    const handleSelectLightingPreset = useCallback((preset) => {
        setActiveLightingPreset(preset.id);
        setCustomExposure(preset.exposure || 1.0);
        setLightingColor(preset.envColor || [1.0, 1.0, 1.0]);
        setEnvLightIntensity(preset.envIntensity ?? 1.0);
        setEnvLightColor(preset.envColor || [1.0, 1.0, 1.0]);
        setRoomLightIntensity(preset.roomLightIntensity ?? 1.0);
        setRoomLightColor(preset.roomLightColor || [1.0, 1.0, 1.0]);
    }, []);

    // Reset all customization to pure original room photo
    const handleResetAll = useCallback(() => {
        setActiveFloorTile(null);
        setActiveWallTile(null);
        setWallColorTiles({ left: null, orange: null, blue: null, green: null });
        setSelectedWall("all");
        setSelectedWallColor("all");
        setTilePattern("grid");
        setGroutColor("white");
        setGroutWidth(2);
        setCustomExposure(1.0);
        setActiveLightingPreset("daylight");
        setIsCompareMode(false);
        if (viewerApiRef.current) {
            viewerApiRef.current.resetView();
        }
    }, []);

    // Interactive Hotspots on Scene (only 'wall' and 'floor' indicators)
    const sceneHotspots = useMemo(() => {
        const initLon = currentRoom?.initialLon ?? 0;
        return [
            {
                id: "wall",
                type: "wall",
                label: "wall",
                title: "Wall Panels",
                lon: initLon,
                lat: 18,
            },
            {
                id: "floor",
                type: "floor",
                label: "floor",
                title: "Floor Surface",
                lon: initLon,
                lat: -36,
            },
        ];
    }, [currentRoom]);

    const handleHotspotClick = useCallback((hs) => {
        if (hs.type === "wall" || hs.id === "wall") {
            setSurfaceTarget("wall");
            setSideTab("design");
        } else if (hs.type === "floor" || hs.id === "floor") {
            setSurfaceTarget("floor");
            setSideTab("design");
        }
    }, []);

    const toggleFavorite = useCallback((id, e) => {
        if (e) e.stopPropagation();
        setFavoriteIds((prev) => ({ ...prev, [id]: !prev[id] }));
    }, []);

    const handleBack = useCallback(() => {
        if (mobilePanel) {
            setMobilePanel(null);
            return;
        }
        if (selectedRoomId) {
            handleBackToSpaces();
            return;
        }
        navigate("/dashboard");
    }, [mobilePanel, selectedRoomId, handleBackToSpaces, navigate]);

    const [downloadingPNG, setDownloadingPNG] = useState(false);

    const handleDownloadPNG = useCallback(async () => {
        if (downloadingPNG) return;
        setDownloadingPNG(true);
        try {
            const res = await viewerApiRef.current?.takeScreenshot({
                roomName: currentRoom?.name || "3D_Room",
                fullView: true,
                width: 1920,
                height: 1080,
                watermark: {
                    enabled: true,
                    brand: " POWERED BY TILEVERZ ",
                },
            });
            toastSuccess(`Downloaded Full View 360 Image (${res?.width || 1920} × ${res?.height || 1080} px)`);
        } catch (err) {
            console.warn("Download failed:", err);
            toastError(err?.message || "Download failed");
        } finally {
            setDownloadingPNG(false);
        }
    }, [downloadingPNG, currentRoom]);

    const hasAnyTilesApplied = Boolean(
        activeFloorTile || activeWallTile || wallColorTiles.left || wallColorTiles.orange || wallColorTiles.blue || wallColorTiles.green
    );

    /* ------------------------------------------------------------------ */
    /* SHARED PIECES (used by both the desktop sidebar and mobile layout) */
    /* ------------------------------------------------------------------ */

    const accent = isDark ? "#38bdf8" : "#000F45";
    const accentBg = isDark ? "rgba(0, 15, 69, 0.4)" : "#eef2ff";
    const idleBorder = isDark ? "1px solid #334155" : "1px solid #e2e8f0";
    const idleBg = isDark ? "#1e293b" : "#fff";
    const labelColor = isDark ? "#94a3b8" : "#64748b";

    // 3D viewer
    const viewerEl = (
        <PanoramaViewer
            key={panoramaUrl}
            panoramaUrl={panoramaUrl}
            autoRotate={autoRotate}
            rotationSpeed={0.08}
            autoRotateStyle={autoRotateStyle}
            autoRotateSpeed={autoRotateSpeed}
            autoRotateDirection={autoRotateDirection}
            fov={currentRoom?.fov || 52}
            minFov={20}
            maxFov={115}
            initialLon={currentRoom?.initialLon ?? 0}
            initialLat={currentRoom?.initialLat ?? 0}
            lightingExposure={customExposure}
            lightingColor={lightingColor}
            envLightIntensity={envLightIntensity}
            envLightColor={envLightColor}
            roomLightIntensity={roomLightIntensity}
            roomLightColor={roomLightColor}
            activeFloorTile={isCompareMode ? null : activeFloorTile}
            activeWallTile={isCompareMode ? null : currentTargetWallTile}
            selectedWall={selectedWall}
            selectedWallColor={selectedWallColor}
            wallColorTiles={isCompareMode ? { left: null, orange: null, blue: null, green: null } : wallColorTiles}
            groutColor={groutColor}
            groutWidth={groutWidth}
            tilePattern={tilePattern}
            activeSurfaceTarget={surfaceTarget}
            hotspots={sceneHotspots}
            onHotspotClick={handleHotspotClick}
            showHotspots={true}
            onViewerReady={(api) => {
                viewerApiRef.current = api;
            }}
        />
    );

    // Compare banner
    const compareBanner = isCompareMode ? (
        <div
            style={{
                position: "absolute",
                top: 14,
                left: "50%",
                transform: "translateX(-50%)",
                background: "rgba(239, 68, 68, 0.90)",
                backdropFilter: "blur(8px)",
                borderRadius: "999px",
                padding: "6px 16px",
                fontSize: "11px",
                fontWeight: 800,
                color: "#ffffff",
                zIndex: 20,
                boxShadow: "0 10px 25px -5px rgba(239, 68, 68, 0.5)",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                whiteSpace: "nowrap",
            }}
        >
            <span>Original Authentic Room Photo (Compare Active)</span>
        </div>
    ) : null;

    // Target wall selector (All Walls + individual walls)
    const activeWallColors = currentRoom?.wallColors || WALL_COLORS;
    const wallSelector = (
        <div
            style={{
                padding: "8px 10px",
                borderRadius: "10px",
                background: isDark ? "#0f172a" : "#f1f5f9",
                border: isDark ? "1px solid #1e293b" : "1px solid #e2e8f0",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                flexShrink: 0,
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor }}>
                    Target Wall ({selectedWallColor === "all" ? "All Walls" : (activeWallColors.find(w => w.id === selectedWallColor)?.shortName || selectedWallColor)})
                </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "4px" }}>
                {/* <button
                    type="button"
                    onClick={() => {
                        setSelectedWallColor("all");
                        setSelectedWall("all");
                    }}
                    style={{
                        padding: "6px 2px",
                        borderRadius: "8px",
                        border: selectedWallColor === "all" ? `1.5px solid ${accent}` : idleBorder,
                        background: selectedWallColor === "all" ? accentBg : idleBg,
                        color: selectedWallColor === "all" ? accent : isDark ? "#f8fafc" : "#334155",
                        fontSize: "10px",
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "center",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "2px",
                    }}
                    title="When a wall tile is active, all walls render tiles simultaneously"
                >
                    <span style={{ fontSize: "9.5px", fontWeight: 700 }}>All Walls</span>
                </button> */}
                {activeWallColors.map((wall) => {
                    const isSelected = selectedWallColor === wall.id;
                    const hasTile = !!wallColorTiles?.[wall.id];
                    return (
                        <button
                            key={wall.id}
                            type="button"
                            onClick={() => {
                                setSelectedWallColor(wall.id);
                                setSelectedWall(wall.id);
                                handleLookAtWall(wall.id);
                            }}
                            style={{
                                padding: "6px 2px",
                                borderRadius: "8px",
                                border: isSelected ? `1.5px solid ${accent}` : idleBorder,
                                background: isSelected ? accentBg : idleBg,
                                color: isSelected ? accent : isDark ? "#f8fafc" : "#334155",
                                fontSize: "10px",
                                fontWeight: 700,
                                cursor: "pointer",
                                textAlign: "center",
                                position: "relative",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                            }}
                            title={`${wall.name}: ${wall.description}`}
                        >
                            <span style={{ fontSize: "14px" }}>{wall.icon || ""}</span>
                            <span style={{ fontSize: "9.5px", fontWeight: 700 }}>
                                {wall.shortName.replace(" Wall", "")}
                            </span>
                            {hasTile && (
                                <span
                                    style={{
                                        position: "absolute",
                                        top: 2,
                                        right: 2,
                                        width: 6,
                                        height: 6,
                                        borderRadius: "50%",
                                        background: "#38bdf8",
                                    }}
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );

    // Size filter + search
    const sizeSelectEl = (
        <select
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            style={{
                border: idleBorder,
                borderRadius: "8px",
                padding: "8px 10px",
                fontSize: "12.5px",
                width: "100%",
                boxSizing: "border-box",
                background: idleBg,
                color: isDark ? "#f8fafc" : "#0f172a",
                outline: "none",
                flexShrink: 0,
            }}
        >
            <option value="all">All sizes</option>
            {uniqueSizes.map((sz) => (
                <option key={sz} value={sz}>
                    {sz}
                </option>
            ))}
        </select>
    );

    const searchEl = (
        <div style={{ position: "relative", width: "100%", flexShrink: 0 }}>
            <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by tile names"
                style={{
                    border: idleBorder,
                    borderRadius: "8px",
                    padding: "7px 10px 7px 30px",
                    fontSize: "12.5px",
                    width: "100%",
                    boxSizing: "border-box",
                    background: idleBg,
                    color: isDark ? "#f8fafc" : "#0f172a",
                    outline: "none",
                }}
            />
            <Search
                size={14}
                style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: isDark ? "#64748b" : "#94a3b8",
                }}
            />
            {searchQuery && (
                <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    style={{
                        position: "absolute",
                        right: "8px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "transparent",
                        border: "none",
                        color: "#94a3b8",
                        cursor: "pointer",
                    }}
                >
                    <X size={13} />
                </button>
            )}
        </div>
    );

    // Paint + lighting panel
    // const paintPanel = (
    //     <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
    //         <div>
    //             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
    //                 <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor, textTransform: "uppercase" }}>
    //                     Paint&apos;s Option
    //                 </span>
    //             </div>
    //             <p style={{ fontSize: "10.5px", color: isDark ? "#64748b" : "#94a3b8", marginBottom: "8px" }}>
    //                 Apply flat tone paint overlay over the active {surfaceTarget}.
    //             </p>
    //             <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "6px" }}>
    //                 {PAINT_PRESET_COLORS.map((color) => (
    //                     <button
    //                         key={color}
    //                         type="button"
    //                         onClick={() => {
    //                             const solidTile = {
    //                                 _id: `paint-${color}`,
    //                                 id: `paint-${color}`,
    //                                 name: `Paint ${color}`,
    //                                 color: color,
    //                                 image: "",
    //                                 finish: "matte",
    //                                 sizeLabel: "Paint Tone",
    //                                 isPaint: true,
    //                             };
    //                             handleSelectTile(solidTile);
    //                         }}
    //                         style={{
    //                             width: "100%",
    //                             paddingBottom: "100%",
    //                             borderRadius: "8px",
    //                             background: color,
    //                             border: isDark ? "1px solid rgba(255,255,255,0.2)" : "1px solid #cbd5e1",
    //                             cursor: "pointer",
    //                             position: "relative",
    //                             transition: "transform 0.15s ease",
    //                         }}
    //                         title={`Apply paint: ${color}`}
    //                     />
    //                 ))}
    //             </div>
    //         </div>

    //         <div>
    //             <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor, textTransform: "uppercase" }}>
    //                 Lighting Mood Presets
    //             </span>
    //             <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", marginTop: "8px" }}>
    //                 {LIGHTING_PRESETS.map((preset) => {
    //                     const isSelected = activeLightingPreset === preset.id;
    //                     return (
    //                         <button
    //                             key={preset.id}
    //                             type="button"
    //                             onClick={() => handleSelectLightingPreset(preset)}
    //                             style={{
    //                                 padding: "8px 10px",
    //                                 borderRadius: "8px",
    //                                 border: isSelected ? `1px solid ${accent}` : idleBorder,
    //                                 background: isSelected ? accentBg : idleBg,
    //                                 color: isSelected ? accent : isDark ? "#f8fafc" : "#334155",
    //                                 fontSize: "11.5px",
    //                                 fontWeight: 700,
    //                                 cursor: "pointer",
    //                                 display: "flex",
    //                                 alignItems: "center",
    //                                 gap: "6px",
    //                             }}
    //                         >
    //                             <span>{preset.icon || "☀️"}</span>
    //                             <span style={{ textTransform: "capitalize" }}>{preset.name}</span>
    //                         </button>
    //                     );
    //                 })}
    //             </div>
    //         </div>

    //         <div style={{ padding: "10px", borderRadius: "8px", background: isDark ? "#1e293b" : "#f8fafc", border: idleBorder }}>
    //             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
    //                 <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#f8fafc" : "#0f172a" }}>
    //                     Exposure Scaling
    //                 </span>
    //                 <span style={{ fontSize: "11px", fontWeight: 700, color: "#38bdf8" }}>
    //                     {customExposure.toFixed(2)}x
    //                 </span>
    //             </div>
    //             <input
    //                 type="range"
    //                 min="0.5"
    //                 max="2.0"
    //                 step="0.05"
    //                 value={customExposure}
    //                 onChange={(e) => setCustomExposure(parseFloat(e.target.value))}
    //                 style={{ width: "100%", accentColor: "#38bdf8" }}
    //             />
    //         </div>
    //     </div>
    // );

    // Layout panel
    const layoutPanel = (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor, textTransform: "uppercase" }}>
                    Layout Presets
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", marginTop: "8px" }}>
                    {LAYOUT_PRESETS.map((layout) => {
                        const isSelected = tilePattern === layout.id;
                        return (
                            <button
                                key={layout.id}
                                type="button"
                                onClick={() => setTilePattern(layout.id)}
                                style={{
                                    border: isSelected ? `2px solid ${accent}` : idleBorder,
                                    borderRadius: "10px",
                                    background: idleBg,
                                    padding: "6px",
                                    cursor: "pointer",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "6px",
                                    textAlign: "center",
                                    alignItems: "center",
                                }}
                                title={layout.label}
                            >
                                <div
                                    style={{
                                        width: "100%",
                                        height: "36px",
                                        borderRadius: "6px",
                                        background: layout.bg,
                                        backgroundSize: layout.bgSize || "auto",
                                        border: "1px solid rgba(0,0,0,0.1)",
                                    }}
                                />
                                <span
                                    style={{
                                        fontSize: "10.5px",
                                        fontWeight: 700,
                                        color: isSelected ? accent : isDark ? "#f8fafc" : "#334155",
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        width: "100%",
                                    }}
                                >
                                    {layout.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* <div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor, textTransform: "uppercase" }}>
                    Tile Laying Pattern
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "8px" }}>
                    {TILE_PATTERNS.map((pat) => (
                        <button
                            key={pat.id}
                            type="button"
                            onClick={() => setTilePattern(pat.id)}
                            style={{
                                padding: "10px",
                                borderRadius: "10px",
                                border: tilePattern === pat.id ? `1.5px solid ${accent}` : idleBorder,
                                background: tilePattern === pat.id ? accentBg : idleBg,
                                color: tilePattern === pat.id ? accent : isDark ? "#f8fafc" : "#334155",
                                fontSize: "12px",
                                fontWeight: 700,
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "4px",
                            }}
                        >
                            <span style={{ fontSize: "18px" }}>{pat.icon}</span>
                            <span>{pat.label}</span>
                        </button>
                    ))}
                </div>
            </div> */}
        </div>
    );

    // Grout panel
    // const groutPanel = (
    //     <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
    //         <div style={{ padding: "10px", borderRadius: "8px", background: isDark ? "#1e293b" : "#f8fafc", border: idleBorder }}>
    //             <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
    //                 <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#f8fafc" : "#0f172a" }}>
    //                     Grout Line Width
    //                 </span>
    //                 <span style={{ fontSize: "11px", fontWeight: 700, color: "#38bdf8" }}>
    //                     {groutWidth} mm
    //                 </span>
    //             </div>
    //             <input
    //                 type="range"
    //                 min="1"
    //                 max="6"
    //                 step="1"
    //                 value={groutWidth}
    //                 onChange={(e) => setGroutWidth(parseInt(e.target.value, 10))}
    //                 style={{ width: "100%", accentColor: "#38bdf8" }}
    //             />
    //         </div>

    //         <div>
    //             <span style={{ fontSize: "11px", fontWeight: 800, color: labelColor, textTransform: "uppercase" }}>
    //                 Grout Color
    //             </span>
    //             <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px", marginTop: "8px" }}>
    //                 {GROUT_PRESET_COLORS.map((hex) => {
    //                     const isSelected = groutColor === hex;
    //                     return (
    //                         <button
    //                             key={hex}
    //                             type="button"
    //                             onClick={() => setGroutColor(hex)}
    //                             style={{
    //                                 padding: "6px",
    //                                 borderRadius: "8px",
    //                                 border: isSelected ? `1.5px solid ${accent}` : idleBorder,
    //                                 background: isSelected ? accentBg : idleBg,
    //                                 cursor: "pointer",
    //                                 display: "flex",
    //                                 flexDirection: "column",
    //                                 alignItems: "center",
    //                                 gap: "4px",
    //                             }}
    //                             title={hex}
    //                         >
    //                             <span
    //                                 style={{
    //                                     width: 20,
    //                                     height: 20,
    //                                     borderRadius: "50%",
    //                                     background: hex,
    //                                     border: "1px solid rgba(0,0,0,0.25)",
    //                                     boxShadow: isSelected ? "0 0 0 2px #38bdf8" : "none",
    //                                 }}
    //                             />
    //                             <span style={{ fontSize: "9px", color: labelColor, textTransform: "uppercase", fontWeight: 700 }}>
    //                                 {hex}
    //                             </span>
    //                         </button>
    //                     );
    //                 })}
    //             </div>
    //         </div>
    //     </div>
    // );

    // 360 rooms selector modal
    const roomsModal = isRoomsModalOpen ? (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 50,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
                background: "rgba(0, 0, 0, 0.8)",
                backdropFilter: "blur(12px)",
            }}
            onClick={() => setIsRoomsModalOpen(false)}
        >
            <div
                style={{
                    position: "relative",
                    width: "100%",
                    maxWidth: "860px",
                    maxHeight: "88vh",
                    overflow: "hidden",
                    borderRadius: "20px",
                    background: "#0f172a",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)",
                    display: "flex",
                    flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "16px 24px",
                        borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                        background: "rgba(15, 23, 42, 0.95)",
                    }}
                >
                    <div>
                        <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#ffffff", margin: 0 }}>
                            Select 3D Space
                        </h2>
                        <p style={{ fontSize: "12px", color: "#94a3b8", margin: "2px 0 0 0" }}>
                            Switch spaces to view authentic panoramic captures
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsRoomsModalOpen(false)}
                        style={{
                            padding: "6px",
                            borderRadius: "10px",
                            background: "rgba(255, 255, 255, 0.1)",
                            border: "none",
                            color: "#cbd5e1",
                            cursor: "pointer",
                        }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div
                    style={{
                        flex: 1,
                        overflowY: "auto",
                        padding: "20px",
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: "16px",
                    }}
                >
                    {ROOMS_360.map((room) => {
                        const isSelected = room.id === selectedRoomId;
                        return (
                            <div
                                key={room.id}
                                onClick={() => handleSelect360Room(room)}
                                style={{
                                    borderRadius: "14px",
                                    overflow: "hidden",
                                    border: isSelected ? "2px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.1)",
                                    background: isSelected ? "rgba(56, 189, 248, 0.15)" : "rgba(255, 255, 255, 0.04)",
                                    cursor: "pointer",
                                    transition: "all 0.2s ease",
                                }}
                            >
                                <div style={{ position: "relative", height: "160px", overflow: "hidden", background: "#1e293b" }}>
                                    <img
                                        src={room.thumbnail}
                                        alt={room.name}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                        onError={(e) => {
                                            e.target.src = room.category === "bedroom"
                                                ? "/panaroma/bedroom/bedroom_1/glossy_A (1).png"
                                                : room.category === "bathroom"
                                                    ? "/panaroma/bathroom/bathroom_1/detect_floor_wall.jpeg"
                                                    : room.category === "outdoor"
                                                        ? "/panaroma/outdoor/outdoor_1/glossy_A (1).png"
                                                        : room.category === "kitchen"
                                                            ? "/panaroma/kitchen/kitchen_1/glossy_A (1).png"
                                                            : "/panaroma/living_room/living_1/glossy_A (1).png";
                                        }}
                                    />
                                    <div
                                        style={{
                                            position: "absolute",
                                            top: "10px",
                                            left: "10px",
                                            padding: "3px 8px",
                                            borderRadius: "999px",
                                            fontSize: "10px",
                                            fontWeight: 700,
                                            background: "rgba(0,0,0,0.65)",
                                            color: "#38bdf8",
                                            backdropFilter: "blur(4px)",
                                        }}
                                    >
                                        {room.badge}
                                    </div>
                                    {isSelected && (
                                        <div
                                            style={{
                                                position: "absolute",
                                                top: "10px",
                                                right: "10px",
                                                width: "24px",
                                                height: "24px",
                                                borderRadius: "50%",
                                                background: "#38bdf8",
                                                color: "#0f172a",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                            }}
                                        >
                                            <Check size={14} strokeWidth={3} />
                                        </div>
                                    )}
                                </div>
                                <div style={{ padding: "12px 14px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#ffffff", margin: 0 }}>
                                            {room.name}
                                        </h3>
                                        <span style={{ fontSize: "11px", color: "#94a3b8", textTransform: "capitalize" }}>
                                            {room.categoryLabel}
                                        </span>
                                    </div>
                                    <p style={{ fontSize: "11.5px", color: "#cbd5e1", margin: "4px 0 0 0" }}>
                                        {room.subtitle}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    ) : null;

    // Upload custom tile modal
    const uploadModal = isUploadModalOpen ? (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 50,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
                background: "rgba(0, 0, 0, 0.8)",
                backdropFilter: "blur(12px)",
            }}
            onClick={() => setIsUploadModalOpen(false)}
        >
            <div
                style={{
                    position: "relative",
                    width: "100%",
                    maxWidth: "420px",
                    borderRadius: "16px",
                    background: "#0f172a",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    padding: "20px",
                    boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)",
                    display: "flex",
                    flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.1)", marginBottom: "16px" }}>
                    <h3 style={{ fontSize: "15px", fontWeight: 700, color: "#ffffff", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                        <Upload size={16} color="#38bdf8" /> Upload Your Tile
                    </h3>
                    <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(false)}
                        style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer" }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleUploadTileSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                            Tile Image
                        </label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                            style={{ width: "100%", fontSize: "12px", color: "#cbd5e1" }}
                        />
                    </div>

                    <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                            Tile Name
                        </label>
                        <input
                            type="text"
                            value={uploadName}
                            onChange={(e) => setUploadName(e.target.value)}
                            placeholder="e.g. Royal Marble White"
                            style={{
                                width: "100%",
                                boxSizing: "border-box",
                                background: "#1e293b",
                                border: "1px solid rgba(255,255,255,0.15)",
                                borderRadius: "8px",
                                padding: "8px 10px",
                                fontSize: "12px",
                                color: "#ffffff",
                                outline: "none",
                            }}
                        />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                                Surface Type
                            </label>
                            <select
                                value={uploadSurfaceType}
                                onChange={(e) => setUploadSurfaceType(e.target.value)}
                                style={{
                                    width: "100%",
                                    boxSizing: "border-box",
                                    background: "#1e293b",
                                    border: "1px solid rgba(255,255,255,0.15)",
                                    borderRadius: "8px",
                                    padding: "8px 10px",
                                    fontSize: "12px",
                                    color: "#ffffff",
                                    outline: "none",
                                }}
                            >
                                <option value="wall">Wall</option>
                                <option value="floor">Floor</option>
                                <option value="both">Both</option>
                            </select>
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                                Tile Size
                            </label>
                            <select
                                value={uploadSizeKey}
                                onChange={(e) => setUploadSizeKey(e.target.value)}
                                style={{
                                    width: "100%",
                                    boxSizing: "border-box",
                                    background: "#1e293b",
                                    border: "1px solid rgba(255,255,255,0.15)",
                                    borderRadius: "8px",
                                    padding: "8px 10px",
                                    fontSize: "12px",
                                    color: "#ffffff",
                                    outline: "none",
                                }}
                            >
                                <option value="300 x 450 mm">300 × 450 mm</option>
                                <option value="600 x 600 mm">600 × 600 mm</option>
                                <option value="600 x 1200 mm">600 × 1200 mm</option>
                                <option value="800 x 1600 mm">800 × 1600 mm</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ paddingTop: "8px", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px" }}>
                        <button
                            type="button"
                            onClick={() => setIsUploadModalOpen(false)}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "8px",
                                background: "#1e293b",
                                border: "1px solid rgba(255,255,255,0.15)",
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#cbd5e1",
                                cursor: "pointer",
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUploading}
                            style={{
                                padding: "8px 16px",
                                borderRadius: "8px",
                                background: "#0284c7",
                                border: "none",
                                fontSize: "12px",
                                fontWeight: 700,
                                color: "#ffffff",
                                cursor: isUploading ? "not-allowed" : "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                            }}
                        >
                            {isUploading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
                            <span>{isUploading ? "Uploading..." : "Upload & Apply"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    ) : null;

    // Outer container styles shared by both layouts
    const rootStyle = {
        display: "flex",
        flexDirection: isTabletOrMobile ? "column" : "row",
        position: isInsideLayout ? "relative" : "fixed",
        inset: isInsideLayout ? "auto" : 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: isInsideLayout ? "100%" : "100vw",
        height: isInsideLayout ? "100%" : "100vh",
        maxHeight: isInsideLayout ? "100%" : "100vh",
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        fontFamily: "Inter, system-ui, sans-serif",
        background: isDark ? "#0b1120" : "#f8fafc",
        zIndex: isInsideLayout ? 1 : 10,
    };

    /* ------------------------------------------------------------------ */
    /* PANORAMA SPACES LISTED GALLERY PAGE (when no room is selected yet) */
    /* ------------------------------------------------------------------ */
    if (!selectedRoomId) {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    width: "100%",
                    background: isDark
                        ? "radial-gradient(ellipse at 50% 0%, #0f2b48 0%, #090d16 55%, #020617 100%)"
                        : "radial-gradient(ellipse at 50% 0%, #e0f2fe 0%, #f1f5f9 55%, #e2e8f0 100%)",
                    color: isDark ? "#f8fafc" : "#0f172a",
                    fontFamily: "Inter, system-ui, sans-serif",
                    position: isInsideLayout ? "relative" : "fixed",
                    inset: isInsideLayout ? "auto" : 0,
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: isInsideLayout ? "100%" : "100vh",
                    overflowY: "auto",
                    zIndex: isInsideLayout ? 1 : 10,
                    boxSizing: "border-box",
                }}
            >
                {/* 1. Header Bar */}
                <header
                    style={{
                        padding: "16px 24px",
                        borderBottom: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.08)",
                        background: isDark ? "rgba(15, 23, 42, 0.75)" : "rgba(255, 255, 255, 0.8)",
                        backdropFilter: "blur(12px)",
                        position: "sticky",
                        top: 0,
                        zIndex: 30,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "12px",
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                        <button
                            type="button"
                            onClick={() => navigate("/dashboard")}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 14px",
                                borderRadius: "10px",
                                border: isDark ? "1px solid rgba(255, 255, 255, 0.15)" : "1px solid rgba(0, 0, 0, 0.15)",
                                background: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                                color: isDark ? "#ffffff" : "#0f172a",
                                fontSize: "12.5px",
                                fontWeight: 700,
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                            }}
                        >
                            <ChevronLeft size={16} /> Back
                        </button>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <Box size={22} color="#38bdf8" />
                            <span style={{ fontSize: "16px", fontWeight: 800, letterSpacing: "0.5px" }}>
                                360° SPATIAL SUITES
                            </span>
                            <span
                                style={{
                                    fontSize: "11px",
                                    padding: "2px 8px",
                                    borderRadius: "999px",
                                    background: "rgba(56, 189, 248, 0.15)",
                                    color: "#38bdf8",
                                    fontWeight: 700,
                                }}
                            >
                                {ROOMS_360.length} Available
                            </span>
                        </div>
                    </div>

                    {hasAnyTilesApplied && (
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "6px 14px",
                                borderRadius: "999px",
                                background: "rgba(16, 185, 129, 0.12)",
                                border: "1px solid rgba(16, 185, 129, 0.35)",
                            }}
                        >
                            <span
                                style={{
                                    width: "8px",
                                    height: "8px",
                                    borderRadius: "50%",
                                    background: "#10b981",
                                    display: "inline-block",
                                    boxShadow: "0 0 8px #10b981",
                                }}
                            />
                            <span style={{ fontSize: "12px", fontWeight: 700, color: isDark ? "#a7f3d0" : "#065f46" }}>
                                Applied Tiles Active
                            </span>
                            <button
                                type="button"
                                onClick={handleResetAll}
                                style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "#f87171",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    textDecoration: "underline",
                                }}
                            >
                                Reset
                            </button>
                        </div>
                    )}
                </header>

                {/* 2. Hero Section */}
                <div style={{ padding: "40px 24px 24px 24px", maxWidth: "1280px", margin: "0 auto", textAlign: "center" }}>
                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 16px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            letterSpacing: "0.5px",
                            background: "rgba(56, 189, 248, 0.1)",
                            border: "1px solid rgba(56, 189, 248, 0.35)",
                            color: "#38bdf8",
                            marginBottom: "16px",
                        }}
                    >
                        {/* <Sparkles size={14} /> */}
                        <span>IMMERSIVE 360° ARCHITECTURAL ENVIRONMENTS</span>
                    </div>

                    <h1
                        style={{
                            fontSize: "clamp(26px, 4vw, 38px)",
                            fontWeight: 800,
                            margin: "0 0 12px 0",
                            letterSpacing: "-0.5px",
                            lineHeight: 1.2,
                            background: isDark
                                ? "linear-gradient(to right, #ffffff, #93c5fd, #38bdf8)"
                                : "linear-gradient(to right, #0f172a, #0369a1, #0284c7)",
                            WebkitBackgroundClip: "text",
                            WebkitTextFillColor: "transparent",
                        }}
                    >
                        Select a 3D Panoramic Space
                    </h1>

                    <p
                        style={{
                            fontSize: "15px",
                            color: isDark ? "#94a3b8" : "#475569",
                            maxWidth: "680px",
                            margin: "0 auto 28px auto",
                            lineHeight: 1.6,
                        }}
                    >
                        Immerse yourself in photorealistic 360° spatial captures. Your selected floor and wall tiles stay active and will automatically render as you open and switch rooms.
                    </p>

                    {/* Active Tiles Persistent Notification Banner */}
                    {hasAnyTilesApplied && (
                        <div
                            style={{
                                maxWidth: "780px",
                                margin: "0 auto 28px auto",
                                padding: "12px 20px",
                                borderRadius: "14px",
                                background: isDark ? "rgba(16, 185, 129, 0.12)" : "rgba(16, 185, 129, 0.08)",
                                border: "1px solid rgba(16, 185, 129, 0.35)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: "12px",
                                backdropFilter: "blur(10px)",
                                textAlign: "left",
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                <span
                                    style={{
                                        width: "10px",
                                        height: "10px",
                                        borderRadius: "50%",
                                        background: "#10b981",
                                        display: "inline-block",
                                        boxShadow: "0 0 10px #10b981",
                                    }}
                                />
                                <span style={{ fontSize: "13px", fontWeight: 700, color: isDark ? "#a7f3d0" : "#065f46" }}>
                                    Tiles Preserved:
                                </span>
                                <span style={{ fontSize: "12.5px", color: isDark ? "#e2e8f0" : "#1e293b" }}>
                                    Floor: <strong>{activeFloorTile?.name || "Standard"}</strong> • Walls: <strong>{activeWallTile?.name || "Custom"}</strong>
                                </span>
                            </div>
                            <span style={{ fontSize: "11.5px", color: isDark ? "#38bdf8" : "#0284c7", fontWeight: 600 }}>
                                ✓ Ready to render in 3D
                            </span>
                        </div>
                    )}

                    {/* Filter Pills & Search Bar */}
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexWrap: "wrap",
                            gap: "12px",
                            marginBottom: "12px",
                        }}
                    >
                        {[
                            { id: "all", label: `All Spaces (${ROOMS_360.length})` },
                            { id: "living_room", label: "Living Rooms" },
                            { id: "kitchen", label: "Kitchens" },
                            { id: "bedroom", label: "Bedrooms" },
                            { id: "bathroom", label: "Bathrooms" },
                            { id: "outdoor", label: "Outdoors" },
                            { id: "atlas", label: "Interactive 3D Atlas" },
                        ].map((tab) => {
                            const active = spacesCategoryFilter === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setSpacesCategoryFilter(tab.id)}
                                    style={{
                                        padding: "8px 18px",
                                        borderRadius: "999px",
                                        border: active
                                            ? "1.5px solid #38bdf8"
                                            : isDark
                                                ? "1px solid rgba(255, 255, 255, 0.12)"
                                                : "1px solid rgba(0, 0, 0, 0.12)",
                                        background: active
                                            ? isDark
                                                ? "rgba(56, 189, 248, 0.18)"
                                                : "#0284c7"
                                            : isDark
                                                ? "rgba(255, 255, 255, 0.04)"
                                                : "#ffffff",
                                        color: active ? (isDark ? "#38bdf8" : "#ffffff") : isDark ? "#cbd5e1" : "#475569",
                                        fontSize: "12.5px",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        transition: "all 0.15s ease",
                                    }}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}

                        {/* Search Input */}
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "6px 14px",
                                borderRadius: "999px",
                                background: isDark ? "rgba(255, 255, 255, 0.06)" : "#ffffff",
                                border: isDark ? "1px solid rgba(255, 255, 255, 0.12)" : "1px solid rgba(0, 0, 0, 0.12)",
                                minWidth: "220px",
                            }}
                        >
                            <Search size={14} color={isDark ? "#94a3b8" : "#64748b"} />
                            <input
                                type="text"
                                value={spacesSearch}
                                onChange={(e) => setSpacesSearch(e.target.value)}
                                placeholder="Search spaces..."
                                style={{
                                    background: "transparent",
                                    border: "none",
                                    outline: "none",
                                    fontSize: "12px",
                                    color: isDark ? "#ffffff" : "#0f172a",
                                    width: "100%",
                                }}
                            />
                            {spacesSearch && (
                                <button
                                    type="button"
                                    onClick={() => setSpacesSearch("")}
                                    style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", padding: 0 }}
                                >
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* 3. Room Cards Grid */}
                <div
                    style={{
                        maxWidth: "1280px",
                        margin: "0 auto",
                        padding: "0 24px 60px 24px",
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                        gap: "24px",
                    }}
                >
                    {displayedRooms.map((room) => {
                        const isAtlas = room.isAtlas;
                        return (
                            <div
                                key={room.id}
                                onClick={() => handleSelect360Room(room)}
                                style={{
                                    borderRadius: "20px",
                                    overflow: "hidden",
                                    border: isDark ? "1px solid rgba(255, 255, 255, 0.12)" : "1px solid rgba(0, 0, 0, 0.1)",
                                    background: isDark ? "rgba(15, 23, 42, 0.82)" : "#ffffff",
                                    backdropFilter: "blur(16px)",
                                    display: "flex",
                                    flexDirection: "column",
                                    cursor: "pointer",
                                    transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                                    boxShadow: isDark
                                        ? "0 10px 30px -10px rgba(0, 0, 0, 0.5)"
                                        : "0 10px 25px -10px rgba(0, 0, 0, 0.08)",
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "translateY(-6px)";
                                    e.currentTarget.style.borderColor = "#38bdf8";
                                    e.currentTarget.style.boxShadow = isDark
                                        ? "0 20px 35px -10px rgba(14, 165, 233, 0.3)"
                                        : "0 20px 35px -10px rgba(14, 165, 233, 0.2)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0)";
                                    e.currentTarget.style.borderColor = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.1)";
                                    e.currentTarget.style.boxShadow = isDark
                                        ? "0 10px 30px -10px rgba(0, 0, 0, 0.5)"
                                        : "0 10px 25px -10px rgba(0, 0, 0, 0.08)";
                                }}
                            >
                                {/* Thumbnail Container */}
                                <div style={{ position: "relative", height: "230px", overflow: "hidden", background: "#0f172a" }}>
                                    <img
                                        src={room.thumbnail}
                                        alt={room.name}
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            objectFit: "cover",
                                            transition: "transform 0.5s ease",
                                        }}
                                        onError={(e) => {
                                            e.target.src = room.category === "bedroom"
                                                ? "/panaroma/bedroom/bedroom_1/glossy_A (1).png"
                                                : room.category === "bathroom"
                                                    ? "/panaroma/bathroom/bathroom_1/detect_floor_wall.jpeg"
                                                    : room.category === "outdoor"
                                                        ? "/panaroma/outdoor/outdoor_1/glossy_A (1).png"
                                                        : room.category === "kitchen"
                                                            ? "/panaroma/kitchen/kitchen_1/glossy_A (1).png"
                                                            : "/panaroma/living_room/living_1/glossy_A (1).png";
                                        }}
                                    />
                                    {/* Badge */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            top: "12px",
                                            left: "12px",
                                            padding: "4px 10px",
                                            borderRadius: "999px",
                                            fontSize: "11px",
                                            fontWeight: 700,
                                            background: isAtlas ? "rgba(14, 165, 233, 0.9)" : "rgba(16, 185, 129, 0.9)",
                                            color: "#ffffff",
                                            backdropFilter: "blur(6px)",
                                            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "4px",
                                        }}
                                    >
                                        {room.badge}
                                    </div>

                                    {/* 360 Indicator */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            bottom: "12px",
                                            right: "12px",
                                            padding: "4px 10px",
                                            borderRadius: "999px",
                                            fontSize: "11px",
                                            fontWeight: 700,
                                            background: "rgba(15, 23, 42, 0.8)",
                                            color: "#38bdf8",
                                            backdropFilter: "blur(6px)",
                                            border: "1px solid rgba(56, 189, 248, 0.4)",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "5px",
                                        }}
                                    >
                                        <RotateCw size={12} /> 360° Spherical
                                    </div>
                                </div>

                                {/* Details */}
                                <div style={{ padding: "20px", display: "flex", flexDirection: "column", flex: 1 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" }}>
                                        <h3 style={{ fontSize: "18px", fontWeight: 800, margin: 0, color: isDark ? "#ffffff" : "#0f172a" }}>
                                            {room.name}
                                        </h3>
                                        <span style={{ fontSize: "11px", color: isDark ? "#94a3b8" : "#64748b", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>
                                            {room.categoryLabel}
                                        </span>
                                    </div>

                                    <p style={{ fontSize: "13px", color: isDark ? "#93c5fd" : "#0284c7", margin: "0 0 10px 0", fontWeight: 600 }}>
                                        {room.subtitle}
                                    </p>

                                    <p style={{ fontSize: "12.5px", color: isDark ? "#94a3b8" : "#475569", margin: "0 0 14px 0", lineHeight: "1.45", flex: 1 }}>
                                        {room.description}
                                    </p>

                                    {/* Features pills */}
                                    {Array.isArray(room.features) && room.features.length > 0 && (
                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
                                            {room.features.slice(0, 3).map((feat, idx) => (
                                                <span
                                                    key={idx}
                                                    style={{
                                                        fontSize: "10.5px",
                                                        fontWeight: 600,
                                                        padding: "3px 8px",
                                                        borderRadius: "6px",
                                                        background: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.05)",
                                                        color: isDark ? "#cbd5e1" : "#475569",
                                                        border: isDark ? "1px solid rgba(255, 255, 255, 0.08)" : "1px solid rgba(0, 0, 0, 0.08)",
                                                    }}
                                                >
                                                    {feat}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Launch button */}
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSelect360Room(room);
                                        }}
                                        style={{
                                            width: "100%",
                                            padding: "11px 16px",
                                            borderRadius: "10px",
                                            border: "none",
                                            background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
                                            color: "#ffffff",
                                            fontSize: "13px",
                                            fontWeight: 700,
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: "8px",
                                            boxShadow: "0 4px 14px rgba(2, 132, 199, 0.35)",
                                            transition: "all 0.2s ease",
                                        }}
                                    >
                                        <span>Open in 3D Visualizer</span>
                                        <ArrowRight size={15} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    /* ------------------------------------------------------------------ */
    /* TABLET / MOBILE LAYOUT                                              */
    /* [ top bar ] [ panorama ] [ pills ] [ options panel ] [ tile strip ] */
    /* ------------------------------------------------------------------ */
    if (isTabletOrMobile) {
        const NAVY = "#0f1a33";
        const barBg = "#0f172a";
        const sheetBg = isDark ? "#111c33" : "#e5e7eb";
        const sheetBorder = isDark ? "1px solid #1e293b" : "1px solid #d1d5db";

        const pillStyle = (active) => ({
            flexShrink: 0,
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "9px 16px",
            borderRadius: "10px",
            border: active ? `1.5px solid ${isDark ? "#38bdf8" : NAVY}` : `1.5px solid ${NAVY}`,
            background: active ? (isDark ? "#e2e8f0" : "#ffffff") : NAVY,
            color: active ? NAVY : "#ffffff",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap",
            lineHeight: 1,
        });

        const togglePanel = (name) => setMobilePanel((prev) => (prev === name ? null : name));

        const panelTitles = {
            wall: "Target wall",
            filter: "Filter tiles",
            grout: "Grout",
            layout: "Layout",
            paint: "Paint & lighting",
        };

        return (
            <div style={rootStyle}>
                {/* TOP BAR: < Dashboard | Select Wall or Floor | download */}
                <div
                    style={{
                        flexShrink: 0,
                        display: "grid",
                        gridTemplateColumns: "auto 1fr auto",
                        alignItems: "center",
                        gap: "12px",
                        padding: "12px 14px",
                        background: barBg,
                        borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                >
                    <button
                        type="button"
                        onClick={handleBackToSpaces}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "9px 14px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255,255,255,0.25)",
                            background: "rgba(255,255,255,0.06)",
                            color: "#ffffff",
                            fontSize: "13px",
                            fontWeight: 700,
                            cursor: "pointer",
                        }}
                    >
                        <ChevronLeft size={16} /> Spaces
                    </button>
                    <div
                        onClick={() => setIsRoomsModalOpen(true)}
                        style={{
                            color: "#ffffff",
                            fontSize: "13px",
                            fontWeight: 700,
                            textAlign: "center",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                        }}
                    >
                        <span>{currentRoom?.name || "3D Visualizer"}</span>
                        <span style={{ fontSize: "10.5px", color: "#38bdf8", textDecoration: "underline" }}>Switch</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleDownloadPNG}
                        disabled={downloadingPNG}
                        title="Download Full View 360 Image (1920 × 1080)"
                        style={{
                            width: "38px",
                            height: "38px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255,255,255,0.25)",
                            background: "rgba(255,255,255,0.04)",
                            color: "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: downloadingPNG ? "wait" : "pointer",
                            opacity: downloadingPNG ? 0.7 : 1,
                        }}
                    >
                        {downloadingPNG ? <RefreshCw size={15} className="animate-spin" /> : <Download size={16} />}
                    </button>
                </div>

                {/* PANORAMA */}
                <div
                    style={{
                        flex: "1 1 0%",
                        minHeight: 0,
                        position: "relative",
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        background: barBg,
                    }}
                >
                    {compareBanner}
                    {viewerEl}
                </div>

                {/* BOTTOM SHEET */}
                <div
                    style={{
                        flexShrink: 0,
                        background: sheetBg,
                        borderTop: sheetBorder,
                        paddingBottom: "env(safe-area-inset-bottom, 0px)",
                        display: "flex",
                        flexDirection: "column",
                    }}
                >
                    <div
                        style={{
                            textAlign: "right",
                            padding: "6px 12px 0",
                            fontSize: "10px",
                            fontWeight: 600,
                            color: isDark ? "#94a3b8" : "#64748b",
                        }}
                    >
                        Powered By <strong style={{ color: isDark ? "#e2e8f0" : "#0f172a" }}>Tileverz</strong>
                    </div>

                    {/* Action pills */}
                    <div
                        style={{
                            display: "flex",
                            gap: "8px",
                            padding: "8px 12px 10px",
                            overflowX: "auto",
                            overflowY: "hidden",
                            WebkitOverflowScrolling: "touch",
                            scrollbarWidth: "none",
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setSurfaceTarget("wall");
                                setMobilePanel((prev) => (surfaceTarget === "wall" && prev === "wall" ? null : "wall"));
                            }}
                            style={pillStyle(surfaceTarget === "wall")}
                        >
                            Wall
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSurfaceTarget("floor");
                                setMobilePanel(null);
                            }}
                            style={pillStyle(surfaceTarget === "floor")}
                        >
                            Floor
                        </button>
                        <button
                            type="button"
                            onClick={handleBack}
                            style={pillStyle(false)}
                            title="Back"
                        >
                            <ChevronLeft size={14} /> Back
                        </button>
                        {canUploadTiles && (
                            <button
                                type="button"
                                onClick={() => {
                                    setUploadSurfaceType(surfaceTarget);
                                    setIsUploadModalOpen(true);
                                }}
                                style={pillStyle(true)}
                            >
                                <Upload size={14} /> Upload
                            </button>
                        )}
                        <button type="button" onClick={() => togglePanel("filter")} style={pillStyle(mobilePanel === "filter")}>
                            <Filter size={14} /> Filter
                        </button>
                        {/* <button type="button" onClick={() => togglePanel("grout")} style={pillStyle(mobilePanel === "grout")}>
                            <Grid size={14} /> Grout
                        </button> */}
                        {/* <button type="button" onClick={() => togglePanel("layout")} style={pillStyle(mobilePanel === "layout")}>
                            <SlidersHorizontal size={14} /> Layout
                        </button> */}
                        {/* <button type="button" onClick={() => togglePanel("paint")} style={pillStyle(mobilePanel === "paint")}>
                            <Paintbrush size={14} /> Paint
                        </button> */}
                        {/* <button type="button" onClick={() => setIsCompareMode((prev) => !prev)} style={pillStyle(isCompareMode)}>
                            <Layers size={14} /> Compare
                        </button> */}
                        <button
                            type="button"
                            onClick={handleResetAll}
                            title="Reset everything"
                            style={{ ...pillStyle(false), padding: "9px 12px" }}
                        >
                            <RotateCcw size={14} />
                        </button>
                    </div>

                    {/* Options panel (Wall target / Filter / Grout / Layout / Paint) */}
                    {mobilePanel && (
                        <div
                            style={{
                                borderTop: sheetBorder,
                                background: isDark ? "#0b1329" : "#f8fafc",
                                padding: "10px 12px 12px",
                                maxHeight: "38vh",
                                overflowY: "auto",
                                overflowX: "hidden",
                                overscrollBehavior: "contain",
                                WebkitOverflowScrolling: "touch",
                                display: "flex",
                                flexDirection: "column",
                                gap: "10px",
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <span style={{ fontSize: "12px", fontWeight: 800, color: isDark ? "#f8fafc" : "#0f172a" }}>
                                    {panelTitles[mobilePanel]}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setMobilePanel(null)}
                                    style={{ background: "transparent", border: "none", color: labelColor, cursor: "pointer", display: "flex" }}
                                    title="Close"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {mobilePanel === "wall" && wallSelector}
                            {mobilePanel === "filter" && (
                                <>
                                    {sizeSelectEl}
                                    {searchEl}
                                </>
                            )}
                            {/* {mobilePanel === "grout" && groutPanel}
                            {mobilePanel === "layout" && layoutPanel}
                            {mobilePanel === "paint" && paintPanel} */}
                        </div>
                    )}

                    {/* Horizontal tile strip */}
                    <div
                        style={{
                            display: "flex",
                            gap: "10px",
                            padding: "10px 12px 12px",
                            overflowX: "auto",
                            overflowY: "hidden",
                            overscrollBehaviorX: "contain",
                            WebkitOverflowScrolling: "touch",
                            borderTop: sheetBorder,
                            background: isDark ? "#0f172a" : "#eceff3",
                        }}
                    >
                        {canUploadTiles && (
                            <button
                                type="button"
                                onClick={() => {
                                    setUploadSurfaceType(surfaceTarget);
                                    setIsUploadModalOpen(true);
                                }}
                                style={{
                                    flexShrink: 0,
                                    width: "72px",
                                    height: "72px",
                                    borderRadius: "10px",
                                    border: `2px dashed ${isDark ? "#38bdf8" : NAVY}`,
                                    background: isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff",
                                    color: isDark ? "#38bdf8" : NAVY,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "4px",
                                    fontSize: "11px",
                                    fontWeight: 800,
                                    cursor: "pointer",
                                }}
                            >
                                <Upload size={18} />
                                Upload
                            </button>
                        )}

                        {isLoadingTiles && tilesList.length === 0 ? (
                            <div
                                style={{
                                    flexShrink: 0,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    padding: "0 12px",
                                    fontSize: "12px",
                                    color: labelColor,
                                }}
                            >
                                <RefreshCw size={16} className="animate-spin" /> Loading tiles...
                            </div>
                        ) : filteredTiles.length > 0 ? (
                            filteredTiles.map((tile) => {
                                const tileId = tile._id || tile.id;
                                const isSelected =
                                    surfaceTarget === "wall"
                                        ? currentTargetWallTile?._id === tile._id || currentTargetWallTile?.id === tile.id
                                        : activeFloorTile?._id === tile._id || activeFloorTile?.id === tile.id;
                                const imgUrl = tile.image || tile.url || getTileThumbnailUrl(tile);
                                const isFav = !!favoriteIds[tileId];

                                return (
                                    <div
                                        key={tileId}
                                        style={{ position: "relative", flexShrink: 0, width: "72px", height: "72px" }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleSelectTile(tile)}
                                            title={`${tile.name} • ${tile.sizeLabel}`}
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                padding: 0,
                                                borderRadius: "10px",
                                                overflow: "hidden",
                                                cursor: "pointer",
                                                border: isSelected
                                                    ? `3px solid ${isDark ? "#38bdf8" : NAVY}`
                                                    : `1px solid ${isDark ? "#334155" : "#9ca3af"}`,
                                                background: "#1e293b",
                                                boxSizing: "border-box",
                                            }}
                                        >
                                            <img
                                                src={imgUrl}
                                                alt={tile.name}
                                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                                onError={(e) => {
                                                    const fallback = getTileThumbnailUrl(tile);
                                                    if (fallback && e.target.src !== fallback) {
                                                        e.target.src = fallback;
                                                    }
                                                }}
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={(e) => toggleFavorite(tileId, e)}
                                            title={isFav ? "Remove from favorites" : "Add to favorites"}
                                            style={{
                                                position: "absolute",
                                                top: "4px",
                                                right: "4px",
                                                width: "20px",
                                                height: "20px",
                                                borderRadius: "999px",
                                                border: "none",
                                                background: "rgba(15, 23, 42, 0.55)",
                                                color: isFav ? "#f87171" : "#ffffff",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                cursor: "pointer",
                                                padding: 0,
                                            }}
                                        >
                                            <Heart size={11} fill={isFav ? "#f87171" : "none"} />
                                        </button>

                                        {tile.canDelete && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteTile(tile, e)}
                                                title="Delete Tile"
                                                style={{
                                                    position: "absolute",
                                                    top: "4px",
                                                    left: "4px",
                                                    width: "20px",
                                                    height: "20px",
                                                    borderRadius: "999px",
                                                    border: "none",
                                                    background: "rgba(15, 23, 42, 0.65)",
                                                    color: "#ffffff",
                                                    fontSize: "12px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    padding: 0,
                                                }}
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <div
                                style={{
                                    flexShrink: 0,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    padding: "0 12px",
                                    fontSize: "12px",
                                    color: labelColor,
                                }}
                            >
                                No tiles found.
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSizeFilter("all");
                                        setSearchQuery("");
                                    }}
                                    style={{ fontSize: "11px", color: "#0284c7", background: "transparent", border: "none", cursor: "pointer", fontWeight: 700 }}
                                >
                                    Clear filters
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {roomsModal}
                {uploadModal}
            </div>
        );
    }

    /* ------------------------------------------------------------------ */
    /* DESKTOP LAYOUT                                                      */
    /* ------------------------------------------------------------------ */
    return (
        <div style={rootStyle}>
            {/* LEFT: 3D Panorama Scene Canvas */}
            <div
                style={{
                    flex: "1 1 0%",
                    minWidth: 0,
                    minHeight: 0,
                    height: "100%",
                    position: "relative",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    background: "#020617",
                }}
            >


                {/* Top-Left Floating Navigation & Space Switcher Bar */}
                <div
                    style={{
                        position: "absolute",
                        top: 14,
                        left: 16,
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        zIndex: 20,
                    }}
                >
                    <button
                        type="button"
                        onClick={handleBackToSpaces}
                        style={{
                            background: "rgba(15, 23, 42, 0.88)",
                            backdropFilter: "blur(12px)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            borderRadius: "999px",
                            padding: "8px 16px",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#f8fafc",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: "pointer",
                            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                            transition: "all 0.2s ease",
                        }}
                        title="Return to Spaces Gallery"
                    >
                        <ChevronLeft size={16} color="#38bdf8" />
                        <span>All Spaces</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsRoomsModalOpen(true)}
                        style={{
                            background: "rgba(15, 23, 42, 0.88)",
                            backdropFilter: "blur(12px)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            borderRadius: "999px",
                            padding: "8px 16px",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#38bdf8",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: "pointer",
                            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                            transition: "all 0.2s ease",
                        }}
                        title="Switch 360 Space"
                    >
                        <Grid size={14} />
                        <span>{currentRoom?.name || "Select Space"}</span>
                        <span
                            style={{
                                fontSize: "10px",
                                background: "rgba(56, 189, 248, 0.2)",
                                color: "#38bdf8",
                                padding: "2px 6px",
                                borderRadius: "6px",
                                marginLeft: "4px",
                            }}
                        >
                            {currentRoom?.badge || "360°"}
                        </span>
                    </button>

                    {hasAnyTilesApplied && (
                        <div
                            style={{
                                background: "rgba(15, 23, 42, 0.88)",
                                backdropFilter: "blur(12px)",
                                border: "1px solid rgba(52, 211, 153, 0.4)",
                                borderRadius: "999px",
                                padding: "8px 14px",
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#6ee7b7",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                            }}
                            title="Custom tiles applied to this room"
                        >
                            <span
                                style={{
                                    width: "8px",
                                    height: "8px",
                                    borderRadius: "50%",
                                    background: "#34d399",
                                    display: "inline-block",
                                    boxShadow: "0 0 8px #34d399",
                                }}
                            />
                            <span>Tiles Active</span>
                        </div>
                    )}

                    {/* Prominent Full View PNG Download Button (always visible in Full View) */}
                    <button
                        type="button"
                        onClick={handleDownloadPNG}
                        disabled={downloadingPNG}
                        style={{
                            background: "rgba(15, 23, 42, 0.88)",
                            backdropFilter: "blur(12px)",
                            border: "1px solid rgba(56, 189, 248, 0.45)",
                            borderRadius: "999px",
                            padding: "8px 16px",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: downloadingPNG ? "wait" : "pointer",
                            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                            transition: "all 0.2s ease",
                            opacity: downloadingPNG ? 0.7 : 1,
                        }}
                        title="Download Full View 360 Image (1920 × 1080)"
                    >
                        {downloadingPNG ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} color="#38bdf8" />}
                        <span>{downloadingPNG ? "Exporting Full View..." : "Download Full View"}</span>
                    </button>
                </div>

                {compareBanner}
                {viewerEl}

                {/* Top-Right Floating Controls (when sidebar is closed in Full View) */}
                {!isSidebarOpen && (
                    <div
                        style={{
                            position: "absolute",
                            top: 14,
                            right: 16,
                            zIndex: 25,
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                        }}
                    >
                        <button
                            type="button"
                            onClick={handleDownloadPNG}
                            disabled={downloadingPNG}
                            style={{
                                background: "rgba(15, 23, 42, 0.88)",
                                backdropFilter: "blur(12px)",
                                border: "1px solid rgba(56, 189, 248, 0.45)",
                                borderRadius: "999px",
                                padding: "8px 16px",
                                fontSize: "12px",
                                fontWeight: 700,
                                color: "#ffffff",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                cursor: downloadingPNG ? "wait" : "pointer",
                                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                                transition: "all 0.2s ease",
                                opacity: downloadingPNG ? 0.7 : 1,
                            }}
                            title="Download Full View 360 Image (1920 × 1080)"
                        >
                            {downloadingPNG ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} color="#38bdf8" />}
                            <span>Full View</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(true)}
                            style={{
                                background: "rgba(15, 23, 42, 0.88)",
                                backdropFilter: "blur(12px)",
                                border: "1px solid rgba(255, 255, 255, 0.2)",
                                borderRadius: "999px",
                                padding: "8px 16px",
                                fontSize: "12px",
                                fontWeight: 700,
                                color: "#38bdf8",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                cursor: "pointer",
                                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                                transition: "all 0.2s ease",
                            }}
                            title="Open Design Sidebar"
                            aria-label="Open Design Sidebar"
                        >
                            <ChevronLeft size={16} />
                            <span>Open Design</span>
                        </button>
                    </div>
                )}

                {/* Boundary Toggle Dock Tab */}
                <button
                    type="button"
                    onClick={() => setIsSidebarOpen((prev) => !prev)}
                    style={{
                        position: "absolute",
                        right: 0,
                        top: "50%",
                        transform: "translateY(-50%)",
                        zIndex: 28,
                        width: "22px",
                        height: "56px",
                        borderRadius: "8px 0 0 8px",
                        border: isDark ? "1px solid #334155" : "1px solid #cbd5e1",
                        borderRight: "none",
                        background: isDark ? "rgba(15, 23, 42, 0.92)" : "rgba(255, 255, 255, 0.95)",
                        backdropFilter: "blur(8px)",
                        color: isDark ? "#94a3b8" : "#64748b",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        boxShadow: "-3px 0 12px rgba(0, 0, 0, 0.25)",
                        transition: "all 0.2s ease",
                        padding: 0,
                    }}
                    title={isSidebarOpen ? "Collapse sidebar" : "Open sidebar"}
                    aria-label={isSidebarOpen ? "Collapse sidebar" : "Open sidebar"}
                >
                    {isSidebarOpen ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
                </button>

                {/* Floating Camera Controls Widget on Canvas */}
                <aside
                    style={{
                        position: "absolute",
                        right: "16px",
                        bottom: "24px",
                        zIndex: 25,
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                    }}
                >
                    {[
                        { title: "Zoom In", icon: <ZoomIn size={16} />, onClick: () => viewerApiRef.current?.zoomIn() },
                        { title: "Zoom Out", icon: <ZoomOut size={16} />, onClick: () => viewerApiRef.current?.zoomOut() },
                    ].map((btn) => (
                        <button
                            key={btn.title}
                            type="button"
                            onClick={btn.onClick}
                            style={{
                                width: "36px",
                                height: "36px",
                                borderRadius: "10px",
                                background: "rgba(15, 23, 42, 0.88)",
                                border: "1px solid rgba(255, 255, 255, 0.2)",
                                color: "#ffffff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                backdropFilter: "blur(8px)",
                                boxShadow: "0 6px 16px rgba(0,0,0,0.4)",
                                transition: "all 0.15s ease",
                            }}
                            title={btn.title}
                        >
                            {btn.icon}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setAutoRotate((prev) => !prev)}
                        style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            background: autoRotate
                                ? "linear-gradient(135deg, #0284c7 0%, #001a6e 100%)"
                                : "rgba(15, 23, 42, 0.88)",
                            border: autoRotate
                                ? "1px solid #38bdf8"
                                : "1px solid rgba(255, 255, 255, 0.2)",
                            color: "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            backdropFilter: "blur(8px)",
                            boxShadow: autoRotate
                                ? "0 0 16px rgba(56, 189, 248, 0.5), 0 6px 16px rgba(0,0,0,0.4)"
                                : "0 6px 16px rgba(0,0,0,0.4)",
                            transition: "all 0.2s ease",
                            position: "relative",
                        }}
                        title={autoRotate ? `Pause Auto-Rotation (${activeStyleObj?.name})` : "Start 360° Auto-Rotation"}
                    >
                        <RotateCw
                            size={16}
                            style={{
                                animation: autoRotate ? "spin 3.5s linear infinite" : "none",
                                color: autoRotate ? "#38bdf8" : "#ffffff",
                            }}
                        />
                        {autoRotate && (
                            <span
                                style={{
                                    position: "absolute",
                                    top: "-3px",
                                    right: "-3px",
                                    width: "8px",
                                    height: "8px",
                                    borderRadius: "50%",
                                    background: "#38bdf8",
                                    boxShadow: "0 0 6px #38bdf8",
                                }}
                            />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsRotateMenuOpen((prev) => !prev)}
                        style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            background: isRotateMenuOpen
                                ? "rgba(56, 189, 248, 0.25)"
                                : "rgba(15, 23, 42, 0.88)",
                            border: isRotateMenuOpen
                                ? "1px solid #38bdf8"
                                : "1px solid rgba(255, 255, 255, 0.2)",
                            color: isRotateMenuOpen ? "#38bdf8" : "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            backdropFilter: "blur(8px)",
                            boxShadow: "0 6px 16px rgba(0,0,0,0.4)",
                            transition: "all 0.15s ease",
                        }}
                        title="Choose Rotation Style & Settings (360 Orbit, Full Zoom-Out, Wave, Swing, Tour, Scan)"
                    >
                        <SlidersHorizontal size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => viewerApiRef.current?.resetView()}
                        style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            background: "rgba(15, 23, 42, 0.88)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            color: "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            backdropFilter: "blur(8px)",
                            boxShadow: "0 6px 16px rgba(0,0,0,0.4)",
                            transition: "all 0.15s ease",
                        }}
                        title="Reset 360 View Camera"
                    >
                        <RotateCcw size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadPNG}
                        disabled={downloadingPNG}
                        style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            background: downloadingPNG ? "rgba(56, 189, 248, 0.25)" : "rgba(15, 23, 42, 0.88)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            color: downloadingPNG ? "#38bdf8" : "#ffffff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: downloadingPNG ? "wait" : "pointer",
                            backdropFilter: "blur(8px)",
                            boxShadow: "0 6px 16px rgba(0,0,0,0.4)",
                            transition: "all 0.15s ease",
                        }}
                        title="Download Full View 360 Image (1920 × 1080)"
                    >
                        {downloadingPNG ? <RefreshCw size={15} className="animate-spin" /> : <Download size={16} />}
                    </button>
                </aside>

                {/* Floating Auto-Rotate Interactive HUD Bar */}
                {autoRotate && (
                    <div
                        style={{
                            position: "absolute",
                            bottom: "24px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            zIndex: 26,
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "6px 12px",
                            borderRadius: "999px",
                            background: "rgba(15, 23, 42, 0.92)",
                            backdropFilter: "blur(14px)",
                            border: "1px solid rgba(56, 189, 248, 0.4)",
                            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(56, 189, 248, 0.25)",
                            color: "#ffffff",
                            maxWidth: "calc(100vw - 32px)",
                        }}
                    >
                        {/* Play/Pause Button */}
                        <button
                            type="button"
                            onClick={() => setAutoRotate((prev) => !prev)}
                            style={{
                                background: "rgba(56, 189, 248, 0.2)",
                                border: "1px solid rgba(56, 189, 248, 0.4)",
                                color: "#38bdf8",
                                width: "28px",
                                height: "28px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                padding: 0,
                            }}
                            title="Pause Auto-Rotation"
                        >
                            <Pause size={13} />
                        </button>

                        {/* Current Style Quick Switch Pill */}
                        <button
                            type="button"
                            onClick={() => {
                                const curIdx = ROTATION_STYLES.findIndex((s) => s.id === autoRotateStyle);
                                const nextStyle = ROTATION_STYLES[(curIdx + 1) % ROTATION_STYLES.length];
                                setAutoRotateStyle(nextStyle.id);
                            }}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                background: "rgba(255, 255, 255, 0.08)",
                                border: "1px solid rgba(255, 255, 255, 0.15)",
                                color: "#ffffff",
                                borderRadius: "999px",
                                padding: "4px 10px",
                                fontSize: "12px",
                                fontWeight: 600,
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                            }}
                            title="Click to cycle rotation styles (Orbit, Full Zoom-Out, Wave, Swing, Tour, Scan)"
                        >
                            {activeStyleObj && <activeStyleObj.icon size={13} style={{ color: activeStyleObj.color }} />}
                            <span>{activeStyleObj?.name || "Rotate"}</span>
                            <span style={{ fontSize: "10px", opacity: 0.6, marginLeft: "2px" }}>⇄</span>
                        </button>

                        {/* Direction Switch */}
                        <button
                            type="button"
                            onClick={() => setAutoRotateDirection((prev) => (prev === 1 ? -1 : 1))}
                            style={{
                                background: "rgba(255, 255, 255, 0.08)",
                                border: "1px solid rgba(255, 255, 255, 0.15)",
                                color: "#94a3b8",
                                width: "28px",
                                height: "28px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                padding: 0,
                                fontSize: "12px",
                            }}
                            title={autoRotateDirection === 1 ? "Direction: Clockwise (Click to reverse)" : "Direction: Counter-Clockwise (Click to reverse)"}
                        >
                            {autoRotateDirection === 1 ? <RotateCw size={13} color="#38bdf8" /> : <RotateCcw size={13} color="#38bdf8" />}
                        </button>

                        {/* Speed Selector Segment */}
                        <div style={{ display: "flex", alignItems: "center", gap: "2px", background: "rgba(0, 0, 0, 0.3)", padding: "2px", borderRadius: "999px" }}>
                            {ROTATION_SPEEDS.map((sp) => (
                                <button
                                    key={sp.value}
                                    type="button"
                                    onClick={() => setAutoRotateSpeed(sp.value)}
                                    style={{
                                        background: autoRotateSpeed === sp.value ? "#38bdf8" : "transparent",
                                        color: autoRotateSpeed === sp.value ? "#0f172a" : "#94a3b8",
                                        border: "none",
                                        borderRadius: "999px",
                                        padding: "3px 7px",
                                        fontSize: "11px",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        transition: "all 0.15s ease",
                                    }}
                                    title={`Speed: ${sp.desc} (${sp.label})`}
                                >
                                    {sp.label}
                                </button>
                            ))}
                        </div>

                        {/* Studio Button */}
                        <button
                            type="button"
                            onClick={() => setIsRotateMenuOpen((prev) => !prev)}
                            style={{
                                background: isRotateMenuOpen ? "rgba(56, 189, 248, 0.25)" : "rgba(255, 255, 255, 0.08)",
                                border: isRotateMenuOpen ? "1px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.15)",
                                color: isRotateMenuOpen ? "#38bdf8" : "#ffffff",
                                borderRadius: "999px",
                                padding: "4px 8px",
                                fontSize: "11px",
                                fontWeight: 600,
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                                cursor: "pointer",
                            }}
                            title="Open 360° Auto-Rotate Studio"
                        >
                            <SlidersHorizontal size={12} />
                            <span>Styles</span>
                        </button>

                        {/* Stop / Dismiss */}
                        <button
                            type="button"
                            onClick={() => setAutoRotate(false)}
                            style={{
                                background: "transparent",
                                border: "none",
                                color: "#64748b",
                                width: "22px",
                                height: "22px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                padding: 0,
                            }}
                            title="Stop Auto-Rotation"
                        >
                            <X size={14} />
                        </button>
                    </div>
                )}

                {/* Auto-Rotate Styles Studio Popover Modal */}
                {isRotateMenuOpen && (
                    <div
                        style={{
                            position: "absolute",
                            right: isSidebarOpen ? "16px" : "60px",
                            bottom: "80px",
                            zIndex: 35,
                            width: "360px",
                            maxWidth: "calc(100vw - 32px)",
                            borderRadius: "16px",
                            background: "rgba(15, 23, 42, 0.95)",
                            backdropFilter: "blur(20px)",
                            border: "1px solid rgba(56, 189, 248, 0.35)",
                            boxShadow: "0 25px 60px rgba(0, 0, 0, 0.75), 0 0 25px rgba(56, 189, 248, 0.15)",
                            color: "#ffffff",
                            overflow: "hidden",
                        }}
                    >
                        {/* Header */}
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                padding: "14px 16px",
                                borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                                background: "linear-gradient(to right, rgba(56, 189, 248, 0.1), transparent)",
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <div
                                    style={{
                                        width: "28px",
                                        height: "28px",
                                        borderRadius: "8px",
                                        background: "rgba(56, 189, 248, 0.18)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        color: "#38bdf8",
                                    }}
                                >
                                    <RotateCw size={15} style={{ animation: autoRotate ? "spin 3s linear infinite" : "none" }} />
                                </div>
                                <div>
                                    <h4 style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#f8fafc" }}>
                                        360° Auto-Rotate Studio
                                    </h4>
                                    <p style={{ margin: 0, fontSize: "10.5px", color: autoRotate ? "#38bdf8" : "#94a3b8" }}>
                                        {autoRotate ? "● Rotation Active" : "○ Currently Paused"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsRotateMenuOpen(false)}
                                style={{
                                    background: "rgba(255, 255, 255, 0.05)",
                                    border: "1px solid rgba(255, 255, 255, 0.1)",
                                    borderRadius: "6px",
                                    width: "26px",
                                    height: "26px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "#94a3b8",
                                    cursor: "pointer",
                                }}
                            >
                                <X size={14} />
                            </button>
                        </div>

                        {/* Master Play / Pause Action Button */}
                        <div style={{ padding: "12px 16px 8px 16px" }}>
                            <button
                                type="button"
                                onClick={() => setAutoRotate((prev) => !prev)}
                                style={{
                                    width: "100%",
                                    padding: "9px 14px",
                                    borderRadius: "10px",
                                    background: autoRotate
                                        ? "linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(220, 38, 38, 0.3))"
                                        : "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
                                    border: autoRotate
                                        ? "1px solid rgba(239, 68, 68, 0.45)"
                                        : "1px solid rgba(56, 189, 248, 0.5)",
                                    color: autoRotate ? "#fca5a5" : "#ffffff",
                                    fontSize: "12px",
                                    fontWeight: 700,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "8px",
                                    cursor: "pointer",
                                    boxShadow: autoRotate ? "none" : "0 4px 14px rgba(2, 132, 199, 0.4)",
                                    transition: "all 0.15s ease",
                                }}
                            >
                                {autoRotate ? (
                                    <>
                                        <Pause size={14} /> Pause Auto-Rotation
                                    </>
                                ) : (
                                    <>
                                        <Play size={14} /> Start Auto-Rotation
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Rotation Style Cards */}
                        <div style={{ padding: "8px 16px", maxHeight: "260px", overflowY: "auto" }}>
                            <label
                                style={{
                                    display: "block",
                                    fontSize: "10.5px",
                                    fontWeight: 700,
                                    textTransform: "uppercase",
                                    letterSpacing: "0.06em",
                                    color: "#94a3b8",
                                    marginBottom: "8px",
                                }}
                            >
                                Select Rotation Style ({ROTATION_STYLES.length})
                            </label>
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                {ROTATION_STYLES.map((st) => {
                                    const isSelected = autoRotateStyle === st.id;
                                    const IconComp = st.icon;
                                    return (
                                        <div
                                            key={st.id}
                                            onClick={() => {
                                                setAutoRotateStyle(st.id);
                                                if (!autoRotate) setAutoRotate(true);
                                            }}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "10px",
                                                padding: "8px 10px",
                                                borderRadius: "10px",
                                                cursor: "pointer",
                                                background: isSelected
                                                    ? "linear-gradient(135deg, rgba(56, 189, 248, 0.18), rgba(2, 132, 199, 0.1))"
                                                    : "rgba(255, 255, 255, 0.03)",
                                                border: isSelected
                                                    ? "1px solid #38bdf8"
                                                    : "1px solid rgba(255, 255, 255, 0.08)",
                                                boxShadow: isSelected ? "0 0 12px rgba(56, 189, 248, 0.2)" : "none",
                                                transition: "all 0.15s ease",
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: "30px",
                                                    height: "30px",
                                                    borderRadius: "8px",
                                                    background: isSelected ? "rgba(56, 189, 248, 0.25)" : "rgba(255, 255, 255, 0.06)",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    color: isSelected ? "#38bdf8" : st.color,
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <IconComp size={16} />
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                                                    <span style={{ fontSize: "12px", fontWeight: 700, color: isSelected ? "#38bdf8" : "#f1f5f9" }}>
                                                        {st.name}
                                                    </span>
                                                    <span
                                                        style={{
                                                            fontSize: "9.5px",
                                                            fontWeight: 700,
                                                            padding: "1px 5px",
                                                            borderRadius: "4px",
                                                            background: isSelected ? "rgba(56, 189, 248, 0.25)" : "rgba(255, 255, 255, 0.08)",
                                                            color: isSelected ? "#38bdf8" : "#94a3b8",
                                                        }}
                                                    >
                                                        {st.badge}
                                                    </span>
                                                </div>
                                                <p style={{ margin: 0, fontSize: "10.5px", color: "#94a3b8", lineHeight: 1.3 }}>
                                                    {st.description}
                                                </p>
                                            </div>
                                            {isSelected && (
                                                <div
                                                    style={{
                                                        width: "18px",
                                                        height: "18px",
                                                        borderRadius: "50%",
                                                        background: "#38bdf8",
                                                        color: "#0f172a",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <Check size={11} strokeWidth={3} />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Direction & Speed Controls */}
                        <div
                            style={{
                                padding: "12px 16px",
                                borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                                background: "rgba(0, 0, 0, 0.25)",
                                display: "flex",
                                flexDirection: "column",
                                gap: "10px",
                            }}
                        >
                            {/* Direction */}
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <span style={{ fontSize: "11px", fontWeight: 600, color: "#cbd5e1" }}>Direction</span>
                                <div style={{ display: "flex", gap: "6px" }}>
                                    <button
                                        type="button"
                                        onClick={() => setAutoRotateDirection(1)}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "4px",
                                            padding: "4px 8px",
                                            borderRadius: "6px",
                                            background: autoRotateDirection === 1 ? "rgba(56, 189, 248, 0.2)" : "rgba(255, 255, 255, 0.05)",
                                            border: autoRotateDirection === 1 ? "1px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.1)",
                                            color: autoRotateDirection === 1 ? "#38bdf8" : "#94a3b8",
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            cursor: "pointer",
                                        }}
                                    >
                                        <RotateCw size={11} /> Clockwise
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAutoRotateDirection(-1)}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "4px",
                                            padding: "4px 8px",
                                            borderRadius: "6px",
                                            background: autoRotateDirection === -1 ? "rgba(56, 189, 248, 0.2)" : "rgba(255, 255, 255, 0.05)",
                                            border: autoRotateDirection === -1 ? "1px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.1)",
                                            color: autoRotateDirection === -1 ? "#38bdf8" : "#94a3b8",
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            cursor: "pointer",
                                        }}
                                    >
                                        <RotateCcw size={11} /> Counter-CW
                                    </button>
                                </div>
                            </div>

                            {/* Speed */}
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <span style={{ fontSize: "11px", fontWeight: 600, color: "#cbd5e1" }}>Speed</span>
                                <div style={{ display: "flex", gap: "4px" }}>
                                    {ROTATION_SPEEDS.map((sp) => (
                                        <button
                                            key={sp.value}
                                            type="button"
                                            onClick={() => setAutoRotateSpeed(sp.value)}
                                            style={{
                                                padding: "4px 9px",
                                                borderRadius: "6px",
                                                background: autoRotateSpeed === sp.value ? "#38bdf8" : "rgba(255, 255, 255, 0.05)",
                                                border: autoRotateSpeed === sp.value ? "1px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.1)",
                                                color: autoRotateSpeed === sp.value ? "#0f172a" : "#94a3b8",
                                                fontSize: "11px",
                                                fontWeight: 700,
                                                cursor: "pointer",
                                                transition: "all 0.15s ease",
                                            }}
                                        >
                                            {sp.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Hint */}
                            <p style={{ margin: 0, fontSize: "10px", color: "#64748b", fontStyle: "italic", textAlign: "center" }}>
                                💡 Dragging camera pauses rotation and resumes smoothly
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* RIGHT: Design Sidebar */}
            <div
                style={{
                    width: isSidebarOpen ? "360px" : "0px",
                    maxWidth: isSidebarOpen ? "360px" : "0px",
                    height: "100%",
                    maxHeight: "100%",
                    minHeight: 0,
                    display: "flex",
                    flexDirection: "column",
                    flexShrink: 0,
                    overflow: "hidden",
                    zIndex: 20,
                    borderLeft: isSidebarOpen ? (isDark ? "1px solid #1e293b" : "1px solid #e2e8f0") : "none",
                    background: isDark ? "#0b1329" : "#ffffff",
                    boxSizing: "border-box",
                    userSelect: "auto",
                    transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1), max-width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
            >
                <div
                    style={{
                        width: "360px",
                        minWidth: "360px",
                        height: "100%",
                        maxHeight: "100%",
                        minHeight: 0,
                        display: "flex",
                        flexDirection: "column",
                        overflow: "hidden",
                    }}
                >
                    {/* 1. Header Row Controls */}
                    <div
                        style={{
                            padding: "10px 14px",
                            borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            background: isDark ? "#0f172a" : "#f8fafc",
                            flexShrink: 0,
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(false)}
                            style={{
                                border: idleBorder,
                                background: idleBg,
                                color: isDark ? "#e2e8f0" : "#475569",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                fontSize: "11px",
                                fontWeight: 700,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                                transition: "all 0.15s ease",
                            }}
                            title="Close Sidebar"
                            aria-label="Close Sidebar"
                        >
                            <ChevronRight size={14} /> Close
                        </button>

                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <button
                                type="button"
                                onClick={() => setIsRoomsModalOpen(true)}
                                style={{
                                    border: idleBorder,
                                    background: idleBg,
                                    color: isDark ? "#e2e8f0" : "#475569",
                                    borderRadius: "6px",
                                    padding: "4px 8px",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                }}
                                title="Switch Room Space"
                            >
                                <Grid size={12} /> Rooms
                            </button>
                            {/* <button
                            type="button"
                            onClick={() => setIsCompareMode((prev) => !prev)}
                            style={{
                                border: isCompareMode ? "1px solid #38bdf8" : idleBorder,
                                background: isCompareMode ? "rgba(56, 189, 248, 0.2)" : idleBg,
                                color: isCompareMode ? "#38bdf8" : isDark ? "#e2e8f0" : "#475569",
                                borderRadius: "6px",
                                padding: "4px 8px",
                                fontSize: "11px",
                                fontWeight: 700,
                                cursor: "pointer",
                            }}
                            title="Toggle Compare Original vs Tiled"
                        >
                            Compare
                        </button> */}

                            <button
                                type="button"
                                onClick={handleDownloadPNG}
                                disabled={downloadingPNG}
                                style={{
                                    border: isDark ? "1px solid rgba(56, 189, 248, 0.45)" : "1px solid rgba(2, 132, 199, 0.45)",
                                    background: isDark ? "rgba(56, 189, 248, 0.15)" : "rgba(2, 132, 199, 0.1)",
                                    color: isDark ? "#38bdf8" : "#0284c7",
                                    borderRadius: "6px",
                                    padding: "4px 9px",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    cursor: downloadingPNG ? "wait" : "pointer",
                                    opacity: downloadingPNG ? 0.7 : 1,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    transition: "all 0.15s ease",
                                }}
                                title="Download Full View 360 Image (1920 × 1080)"
                            >
                                {downloadingPNG ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />} Full View
                            </button>

                            <button
                                type="button"
                                onClick={() => viewerApiRef.current?.resetView()}
                                style={{
                                    border: idleBorder,
                                    background: idleBg,
                                    color: isDark ? "#e2e8f0" : "#475569",
                                    borderRadius: "6px",
                                    padding: "5px",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                                title="Reset Camera Angles"
                            >
                                <RotateCcw size={12} />
                            </button>

                            {hasAnyTilesApplied && (
                                <button
                                    type="button"
                                    onClick={handleResetAll}
                                    style={{
                                        border: "1px solid rgba(239, 68, 68, 0.4)",
                                        background: "rgba(239, 68, 68, 0.15)",
                                        color: "#f87171",
                                        borderRadius: "6px",
                                        padding: "5px",
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                    title="Remove All Tiles"
                                >
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* 2. Surface Title & Details */}
                    <div
                        style={{
                            padding: "10px 14px",
                            borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
                            flexShrink: 0,
                        }}
                    >
                        <div
                            style={{
                                fontSize: "14px",
                                fontWeight: 800,
                                color: isDark ? "#f8fafc" : "#0f172a",
                                textTransform: "capitalize",
                            }}
                        >
                            {surfaceTarget}
                        </div>
                        <div style={{ fontSize: "11px", color: labelColor, marginTop: "1px" }}>
                            Wall and floor are edited independently
                        </div>
                    </div>

                    {/* 3. Tab Navigation Buttons */}
                    <div
                        style={{
                            padding: "8px 10px",
                            borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
                            display: "grid",
                            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                            gap: "4px",
                            background: isDark ? "#0f172a" : "#f8fafc",
                            flexShrink: 0,
                        }}
                    >
                        {[
                            { id: "design", label: "Design" },
                            // { id: "paint", label: "Paint" },
                            // { id: "layout", label: "Layout" },
                            // { id: "grout", label: "Grout" },
                            // { id: "product", label: "Product" },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setSideTab(tab.id)}
                                style={{
                                    border: sideTab === tab.id ? `1px solid ${accent}` : idleBorder,
                                    background: sideTab === tab.id ? accentBg : idleBg,
                                    color: sideTab === tab.id ? accent : isDark ? "#e2e8f0" : "#6b7280",
                                    borderRadius: "8px",
                                    padding: "6px 2px",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    textAlign: "center",
                                    whiteSpace: "nowrap",
                                    transition: "all 0.15s ease",
                                }}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* 4. Tab Content Area */}
                    <div
                        className="tiles-tab-scroll-container"
                        onWheel={(e) => {
                            e.stopPropagation();
                        }}
                        style={{
                            flex: "1 1 0%",
                            minHeight: 0,
                            height: 0,
                            maxHeight: "100%",
                            // Design tab: wrapper does NOT scroll (only the tile list does).
                            overflowY: sideTab === "design" ? "hidden" : "auto",
                            overflowX: "hidden",
                            overscrollBehavior: "contain",
                            overscrollBehaviorY: "contain",
                            WebkitOverflowScrolling: "touch",
                            touchAction: "pan-y",
                            scrollbarWidth: "thin",
                            scrollbarColor: isDark ? "#334155 #0b1329" : "#cbd5e1 #f8fafc",
                            padding: "12px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                            boxSizing: "border-box",
                            width: "100%",
                        }}
                    >
                        <style>{`
                        .tiles-tab-scroll-container {
                            scrollbar-width: thin;
                            scrollbar-color: ${isDark ? "#334155 #0b1329" : "#cbd5e1 #f8fafc"};
                        }
                        .tiles-tab-scroll-container::-webkit-scrollbar {
                            width: 7px;
                        }
                        .tiles-tab-scroll-container::-webkit-scrollbar-track {
                            background: ${isDark ? "#0b1329" : "#f8fafc"};
                            border-radius: 4px;
                        }
                        .tiles-tab-scroll-container::-webkit-scrollbar-thumb {
                            background: ${isDark ? "#334155" : "#cbd5e1"};
                            border-radius: 4px;
                        }
                        .tiles-tab-scroll-container::-webkit-scrollbar-thumb:hover {
                            background: ${isDark ? "#475569" : "#94a3b8"};
                        }
                    `}</style>

                        {/* TAB: DESIGN (fixed controls on top, only the tile list scrolls) */}
                        {sideTab === "design" && (
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "10px",
                                    flex: "1 1 0%",
                                    minHeight: 0,
                                    height: "100%",
                                }}
                            >
                                {/* FIXED PART */}
                                <div style={{ display: "flex", flexDirection: "column", gap: "10px", flexShrink: 0 }}>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", flexShrink: 0 }}>
                                        {["floor", "wall"].map((target) => (
                                            <button
                                                key={target}
                                                type="button"
                                                onClick={() => setSurfaceTarget(target)}
                                                style={{
                                                    border: surfaceTarget === target ? `1px solid ${accent}` : idleBorder,
                                                    background: surfaceTarget === target ? accentBg : idleBg,
                                                    color: surfaceTarget === target ? accent : isDark ? "#e2e8f0" : "#475569",
                                                    borderRadius: "8px",
                                                    padding: "7px",
                                                    fontSize: "12px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    transition: "all 0.15s ease",
                                                    textTransform: "capitalize",
                                                }}
                                            >
                                                {target}
                                            </button>
                                        ))}
                                    </div>

                                    {surfaceTarget === "wall" && wallSelector}

                                    {canUploadTiles && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setUploadSurfaceType(surfaceTarget);
                                                setIsUploadModalOpen(true);
                                            }}
                                            style={{
                                                width: "100%",
                                                padding: "9px 14px",
                                                borderRadius: "10px",
                                                border: `1.5px dashed ${accent}`,
                                                background: isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff",
                                                color: accent,
                                                fontSize: "12.5px",
                                                fontWeight: 800,
                                                cursor: "pointer",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                gap: "8px",
                                                boxSizing: "border-box",
                                                transition: "all 0.2s ease",
                                                flexShrink: 0,
                                            }}
                                        >
                                            <Upload size={15} /> Upload your tile
                                        </button>
                                    )}

                                    {sizeSelectEl}
                                    {searchEl}
                                </div>

                                {/* SCROLLING PART: only the tile list scrolls */}
                                <div
                                    className="tiles-tab-scroll-container"
                                    onWheel={(e) => {
                                        e.stopPropagation();
                                    }}
                                    style={{
                                        flex: "1 1 0%",
                                        minHeight: 0,
                                        overflowY: "auto",
                                        overflowX: "hidden",
                                        overscrollBehavior: "contain",
                                        WebkitOverflowScrolling: "touch",
                                        touchAction: "pan-y",
                                    }}
                                >
                                    {isLoadingTiles && tilesList.length === 0 ? (
                                        <div style={{ fontSize: "12px", color: labelColor, padding: "16px 0", textAlign: "center" }}>
                                            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-500" />
                                            Loading tiles from API...
                                        </div>
                                    ) : filteredTiles.length > 0 ? (
                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingBottom: "32px" }}>
                                            {filteredTiles.map((tile) => {
                                                const isSelected =
                                                    surfaceTarget === "wall"
                                                        ? currentTargetWallTile?._id === tile._id || currentTargetWallTile?.id === tile.id
                                                        : activeFloorTile?._id === tile._id || activeFloorTile?.id === tile.id;

                                                const imgUrl = tile.image || tile.url || getTileThumbnailUrl(tile);

                                                return (
                                                    <div
                                                        key={tile._id || tile.id}
                                                        style={{ position: "relative", width: "100%" }}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectTile(tile)}
                                                            style={{
                                                                width: "100%",
                                                                boxSizing: "border-box",
                                                                display: "flex",
                                                                gap: "10px",
                                                                alignItems: "center",
                                                                border: isSelected ? `2px solid ${accent}` : idleBorder,
                                                                background: isSelected
                                                                    ? (isDark ? "rgba(0, 15, 69, 0.35)" : "#eef2ff")
                                                                    : idleBg,
                                                                borderRadius: "12px",
                                                                padding: "8px",
                                                                textAlign: "left",
                                                                cursor: "pointer",
                                                                transition: "all 0.15s ease",
                                                            }}
                                                        >
                                                            <img
                                                                src={imgUrl}
                                                                alt={tile.name}
                                                                style={{
                                                                    width: "64px",
                                                                    height: "64px",
                                                                    borderRadius: "8px",
                                                                    objectFit: "cover",
                                                                    flexShrink: 0,
                                                                    background: "#1e293b",
                                                                }}
                                                                onError={(e) => {
                                                                    const fallback = getTileThumbnailUrl(tile);
                                                                    if (fallback && e.target.src !== fallback) {
                                                                        e.target.src = fallback;
                                                                    }
                                                                }}
                                                            />
                                                            <div style={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
                                                                <div
                                                                    style={{
                                                                        fontSize: "12px",
                                                                        fontWeight: 800,
                                                                        color: isSelected ? accent : (isDark ? "#f8fafc" : "#334155"),
                                                                        whiteSpace: "nowrap",
                                                                        overflow: "hidden",
                                                                        textOverflow: "ellipsis",
                                                                    }}
                                                                >
                                                                    {tile.name}
                                                                </div>
                                                                <div style={{ fontSize: "11px", color: labelColor, marginTop: "2px" }}>
                                                                    {tile.sizeLabel}
                                                                </div>
                                                                {tile.finish && (
                                                                    <div
                                                                        style={{
                                                                            fontSize: "9.5px",
                                                                            color: isDark ? "#64748b" : "#94a3b8",
                                                                            textTransform: "capitalize",
                                                                            marginTop: "1px",
                                                                        }}
                                                                    >
                                                                        {tile.finish}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </button>

                                                        {tile.canDelete && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => handleDeleteTile(tile, e)}
                                                                title="Delete Tile"
                                                                style={{
                                                                    position: "absolute",
                                                                    top: "10px",
                                                                    right: "10px",
                                                                    width: "20px",
                                                                    height: "20px",
                                                                    borderRadius: "999px",
                                                                    border: "none",
                                                                    background: "rgba(15, 23, 42, 0.65)",
                                                                    color: "#ffffff",
                                                                    fontSize: "12px",
                                                                    fontWeight: 700,
                                                                    cursor: "pointer",
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                }}
                                                            >
                                                                ×
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div style={{ textAlign: "center", padding: "24px 10px", color: labelColor }}>
                                            <p style={{ fontSize: "12px" }}>No tiles found for this filter.</p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSizeFilter("all");
                                                    setSearchQuery("");
                                                }}
                                                style={{
                                                    marginTop: "8px",
                                                    fontSize: "11px",
                                                    color: "#38bdf8",
                                                    background: "transparent",
                                                    border: "none",
                                                    cursor: "pointer",
                                                    fontWeight: 700,
                                                }}
                                            >
                                                Clear filters
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* {sideTab === "paint" && paintPanel}
                    {sideTab === "layout" && layoutPanel}
                    {sideTab === "grout" && groutPanel} */}

                        {/* TAB: PRODUCT */}
                        {sideTab === "product" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                {[
                                    {
                                        key: "wall",
                                        title: "Wall Surface Tile",
                                        tile: activeWallTile,
                                        empty: "Original authentic room wall photo",
                                        onClear: () => {
                                            if (selectedWallColor && selectedWallColor !== "all") {
                                                setWallColorTiles((prev) => ({ ...prev, [selectedWallColor]: null }));
                                                setActiveWallTile(null);
                                            } else {
                                                setActiveWallTile(null);
                                                setWallColorTiles({ left: null, orange: null, blue: null, green: null });
                                            }
                                        },
                                    },
                                    {
                                        key: "floor",
                                        title: "Floor Surface Tile",
                                        tile: activeFloorTile,
                                        empty: "Original authentic room floor photo",
                                        onClear: () => setActiveFloorTile(null),
                                    },
                                ].map((item) => (
                                    <div
                                        key={item.key}
                                        style={{ padding: "12px", borderRadius: "10px", background: isDark ? "#1e293b" : "#f8fafc", border: idleBorder }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                            <span style={{ fontSize: "12px", fontWeight: 800, color: isDark ? "#f8fafc" : "#0f172a" }}>
                                                {item.title}
                                            </span>
                                            {item.tile && (
                                                <button
                                                    type="button"
                                                    onClick={item.onClear}
                                                    style={{ fontSize: "11px", color: "#f87171", background: "transparent", border: "none", cursor: "pointer", fontWeight: 700 }}
                                                >
                                                    Clear
                                                </button>
                                            )}
                                        </div>
                                        {item.tile ? (
                                            <div style={{ display: "flex", gap: "10px", marginTop: "8px", alignItems: "center" }}>
                                                <img
                                                    src={item.tile.image || item.tile.url || getTileThumbnailUrl(item.tile)}
                                                    alt={item.tile.name}
                                                    style={{ width: "48px", height: "48px", borderRadius: "8px", objectFit: "cover" }}
                                                    onError={(e) => {
                                                        const fb = getTileThumbnailUrl(item.tile);
                                                        if (fb && e.target.src !== fb) e.target.src = fb;
                                                    }}
                                                />
                                                <div>
                                                    <div style={{ fontSize: "12px", fontWeight: 700, color: isDark ? "#f8fafc" : "#0f172a" }}>
                                                        {item.tile.name}
                                                    </div>
                                                    <div style={{ fontSize: "11px", color: labelColor }}>
                                                        {item.tile.sizeLabel} • {item.tile.finish}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div style={{ fontSize: "11px", color: isDark ? "#64748b" : "#94a3b8", marginTop: "6px" }}>
                                                {item.empty}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {roomsModal}
            {uploadModal}
        </div>
    );
}