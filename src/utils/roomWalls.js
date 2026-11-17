/**
 * Room Wall definitions for spatial camera orientation and floor plan navigation.
 * In detect_floor_wall.png, the Blue channel marks all 4 room walls.
 * When a wall tile is active, all 4 walls render tiles simultaneously.
 */
export const ROOM_WALLS = [
    {
        id: "tv",
        name: "TV Accent Wall",
        shortName: "TV Wall",
        icon: "📺",
        lon: 80,
        lat: 2,
        uCenter: 0.75, // Right wall in equirectangular projection
        description: "Smart cinema display & floating console wall",
        isAccent: true,
    },
    {
        id: "sofa",
        name: "Sofa Lounge Wall",
        shortName: "Sofa Wall",
        icon: "🛋️",
        lon: -90,
        lat: -2,
        uCenter: 0.25, // Left wall in equirectangular projection
        description: "Deep-seating sectional couch feature wall",
        isAccent: false,
    },
    {
        id: "window",
        name: "Bay Window Wall",
        shortName: "Window Wall",
        icon: "🪟",
        lon: 0,
        lat: 2,
        uCenter: 0.50, // Front wall in equirectangular projection
        description: "Recessed panoramic bay window alcove wall",
        isAccent: false,
    },
    {
        id: "entrance",
        name: "Entrance Wall",
        shortName: "Entrance Wall",
        icon: "🚪",
        lon: 175,
        lat: -2,
        uCenter: 0.00, // Back wall in equirectangular projection
        description: "Entrance foyer & yellow armchair wall",
        isAccent: false,
    },
];

export const ALL_WALL_IDS = ["tv", "sofa", "window", "entrance"];

export const WALL_ID_MAP = {
    all: 0,
    tv: 1,
    sofa: 2,
    window: 3,
    entrance: 4,
};

/**
 * Color-based Wall definitions from public/new/living_room_1/detect_floor_wall.png:
 * - Orange / Coral: Sofa wall, bay window left wall, entrance right wall
 * - Sky-Blue: TV wall, entrance left wall
 * - Bright Green: Entrance center feature partition
 */
export const WALL_COLORS = [
    {
        id: "orange",
        colorId: 1,
        name: "Orange Wall (Sofa & Alcove)",
        shortName: "Orange Wall",
        colorHex: "#e06c6c",
        badgeBg: "bg-orange-500",
        icon: "🛋️",
        lon: -90,
        lat: -2,
        description: "Sofa lounge & alcove walls (Orange in detect_floor_wall)",
    },
    {
        id: "blue",
        colorId: 2,
        name: "Sky Blue Wall (TV Wall)",
        shortName: "Blue Wall",
        colorHex: "#55a2f2",
        badgeBg: "bg-sky-500",
        icon: "📺",
        lon: 80,
        lat: 2,
        description: "TV entertainment console wall (Sky-Blue in detect_floor_wall)",
    },
    {
        id: "green",
        colorId: 3,
        name: "Green Wall (Foyer Feature)",
        shortName: "Green Wall",
        colorHex: "#66d066",
        badgeBg: "bg-emerald-500",
        icon: "🚪",
        lon: 175,
        lat: -2,
        description: "Entrance foyer accent partition (Green in detect_floor_wall)",
    },
    {
        id: "left",
        colorId: 4,
        name: "Left Wall",
        shortName: "Left Wall",
        colorHex: "#ff6300",
        badgeBg: "bg-orange-600",
        icon: "🪟",
        lon: -90,
        lat: 0,
        description: "Left wall (Detect color #ff6300)",
    },
];

export const WALL_COLOR_ID_MAP = {
    all: 0,
    orange: 1,
    blue: 2,
    green: 3,
    left: 4,
};


