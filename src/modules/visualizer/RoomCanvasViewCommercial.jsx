import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import {
  getRoomImageListByCategory,
  getRoomCategories,
  getRoomImageUrl,
  uploadRoomImage,
  deleteRoomImage,
  deleteRoomImageById,
  getVisualizerTiles,
  uploadVisualizerTile,
  deleteVisualizerTile,
  exportRoomDesign,
  getAppSettings,
} from "../../services/api";
import DesignModal from "../../components/DesignModal";
import {
  ImagePlus,
  Upload,
  RotateCcw,
  Download,
  Layers,
  X,
  Filter,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Heart,
  Grid,
  Sliders,
  Maximize2,
  Check,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  generateTilePattern,
  generateBathroomPlacedRowsPattern,
  canPlaceNextBathroomWallRow,
  normalizeWallTileExtentsMm,
  parseTileSizeMm,
} from "../../utils/tileUtils";
import { isPsdFile, extractPsdLayersFromFile } from "../../utils/psdToImage";
import {
  TILE_SIZE_OPTIONS,
  UPLOAD_TILE_SIZE_OPTIONS,
  CUSTOM_SIZE_VALUE,
  getSizeByLabel,
  isCustomSize,
} from "../../utils/tileSizeOptions";
import RoomCanvasEngine from "./RoomCanvasEngine";
import SurfaceIndicator from "./components/SurfaceIndicator";
import { ROOM_CALIBRATION_FT } from "./renderer/textureMapper";
import { confirmToast, toastError, toastSuccess } from "../../utils/toast";
import { useAppSelector, useAppDispatch } from "../../store/hooks";
import { logout as logoutAction } from "../../store/slices/authSlice";
import { useApp } from "../../context/AppContext";
import { filterVisualizerTilesForUser } from "../../utils/tileVisibility";

// Straight + auto repeats: full grid with vertical/horizontal grout (reference bathroom style).
// Tile counts derive from ROOM_CALIBRATION_FT (18′×10′) and each tile’s real size (mm or ft).
const INITIAL_SETTINGS = {
  layout: "straight",
  groutSize: 0,
  groutColor: "transparent",
  rotationDeg: 0,
  solidColor: null,
  rowCount: 0,
  columnCount: 0,
  tileSpans: {},
  /** Bathroom/kitchen row walls: 0 = one stack on the wall; >0 repeats that stack upward (capped). */
  wallMaxTileCourses: 0,
  /** Bathroom wall: skip N “courses” from floor before first row (each course = first row tile height + grout). */
  wallSkipBottomCourses: 0,
};
const MAX_SELECTED_DESIGNS = 15;
const DEFAULT_CATEGORIES = [
  "living-room",
  "kitchen",
  "bedroom",
  "bathroom",
  "commercial",
  // "elevation",
  "portico",
  "staircase",
  // "outdoor",
];
const HIDDEN_ROOM_CATEGORIES = new Set(["hall", "balcony", "outdoor"]);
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
const GROUT_PRESET_COLORS = [
  "#3f3f46",
  "#a3a3a3",
  "#8d8d8d",
  "#6b7280",
  "#6b6767",
  "#57534e",
  "#6b463b",
  "#b48a80",
  "#b8b49b",
  "#d4d4d8",
  "#cabfae",
  "#8c8c7d",
  "#9a9a90",
  "#b0b0b0",
  "#beb9b6",
  "#d4d1cc",
  "#a88f6d",
  "#b89b74",
];
// Soft neutral paint palette for wall / tile overlays
const PAINT_PRESET_COLORS = [
  "#1f2933",
  "#4b5563",
  "#6b7280",
  "#9ca3af",
  "#111827",
  "#374151",
  "#9b5d4a",
  "#b08c7a",
  "#f3f4f6",
  "#e5e7eb",
  "#d4d4d4",
  "#cbd5f5",
  "#e5d5c3",
  "#d6c3a5",
  "#a8a29e",
  "#9ca38f",
  "#e7e5e4",
  "#f5f5f4",
  "#fef3c7",
  "#f5deb3",
];
// Placeholder when room image fails to load (e.g. missing bathroom.png)
const PLACEHOLDER_ROOM_THUMB =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect fill="#e5e7eb" width="400" height="300"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-size="14" font-family="sans-serif">Room</text></svg>',
  );
const FALLBACK_TILES = [
  {
    _id: "fallback-calacatta-marble",
    name: "Calacatta Marble",
    image: "/designs/marble_tile_premium.png",
    sizeLabel: "600 x 1200 MM",
    dimensions: { width: 600, height: 1200 },
    category: "general",
    surfaceType: "floor",
  },
  {
    _id: "fallback-grey-stone",
    name: "Grey Stone",
    image: "/designs/grey_tiles_13_diffuse.png",
    sizeLabel: "600 x 600 MM",
    dimensions: { width: 600, height: 600 },
    category: "general",
    surfaceType: "floor",
  },
  {
    _id: "fallback-beige-wall",
    name: "Beige Wall",
    image: "/designs/tile1.png",
    sizeLabel: "300 x 600 MM",
    dimensions: { width: 300, height: 600 },
    category: "general",
    surfaceType: "wall",
  },
  {
    _id: "fallback-slate-wall",
    name: "Slate Wall",
    image: "/designs/tiles11.png",
    sizeLabel: "300 x 600 MM",
    dimensions: { width: 300, height: 600 },
    category: "general",
    surfaceType: "wall",
  },
];

const DEFAULT_TILE_PICKER_MODE = /** @type {'dropdown'|'fullList'} */ (
  "dropdown"
);
const LOCAL_ROOM_CATEGORY_PATHS = {
  "living-room": {
    folder: "livingroom",
    rooms: ["living-1", "living-2", "livingroom-6", "living-7", "living-8"],
  },
  kitchen: {
    folder: "kitchen",
    rooms: ["kitchen-1", "kitchen-2", "kitchen-6", "kitchen-7"],
  },
  bedroom: {
    folder: "bedroom",
    rooms: ["bedroom-1", "bedroom-3", "bedroom-4", "bedroom-7"],
  },
  bathroom: {
    folder: "bathroom",
    rooms: [
      "bathroom-1",
      "bathroom-2",
      "bathroom-3",
      "bathroom-4",
      "bathroom-5",
      "bathroom-6",
      "bathroom-7",
      "bathroom-8",
      "bathroom-9",
      "bathroom-10",
      "bathroom-11",
      "bathroom-12",
      "bathroom-13",
    ],
  },
  commercial: { folder: "commercial", rooms: ["commercial-1", "commercial-2"] },
  // elevation: { folder: "elevation", rooms: ["elevation-1", "elevation-2"] },
  portico: {
    folder: "portico",
    rooms: ["portico-1", "portico-2", "portico-6", "portico-7"],
  },
  staircase: { folder: "staircase", rooms: ["staircase-1", "staircase-2"] },
  // outdoor: { folder: "outdoor", rooms: ["outdoor-1", "outdoor-2"] },
};
const LOCAL_JSON_ROOMS_CACHE = new Map();
// const LOCAL_ROOM_CONFIGS = {
//   bedroom: [
//     // Existing bedroom mask-based room: both floor and wall are editable
//     {
//       id: 'local-bedroom-mask-room',
//       filename: 'Bedroom (Mask Room)',
//       key: 'local-bedroom-mask-room',
//       category: 'bedroom',
//       url: '/rooms/bedroom/bedroom.png',
//       roomConfig: {
//         background: '/rooms/bedroom/bedroom.png',
//         surfaces: {
//           floor: { mask: '/rooms/bedroom/bedroom_floor_mask.png', label: 'Floor' },
//           wall: { mask: '/rooms/bedroom/bedroom_wall_mask.png', label: 'Wall' },
//         },
//       },
//       source: 'local',
//     },
//     // New Bedroom-1 room: single-surface config (update paths to your actual assets)
//     {
//       id: 'local-bedroom-1',
//       filename: 'Bedroom-1',
//       key: 'local-bedroom-1',
//       category: 'bedroom',
//       // NOTE: Files live in public/rooms/bedroom-1 as shown in your screenshot.
//       // Make sure the extensions below (.png) match your actual files (.png if needed).
//       url: '/rooms/bedroom-1/bed-room_wall-original.png',
//       roomConfig: {
//         background: '/rooms/bedroom-1/bed-room_wall-original.png',
//         surfaces: {
//           wall: { mask: '/rooms/bedroom-1/bed-room_wall_mask.png', label: 'Wall' },
//           floor: { mask: '/rooms/bedroom-1/bed-room_floor-bg.png', label: 'Floor' },
//         },
//       },
//       source: 'local',
//     },
//   ],
//   'living-room': [
//     // Living Room local room: assets live in public/rooms/livingroom
//     {
//       id: 'local-living-room',
//       filename: 'Living Room',
//       key: 'local-living-room',
//       category: 'living-room',
//       // Background = original photo without tiles
//       url: '/rooms/livingroom/Living-Room-original.png',
//       roomConfig: {
//         background: '/rooms/livingroom/Living-Room-original.png',
//         surfaces: {
//           // Mask image = wall-only area (white wall, dark/black elsewhere)
//           wall: { mask: '/rooms/livingroom/LivingRoom.png', label: 'Wall' },
//           // New floor layer: Living Room-floor-bg asset (white floor, dark/black elsewhere)
//           // Make sure the extension (.png) matches your actual file.
//           floor: { mask: '/rooms/livingroom/Living Room-floor-bg.png', label: 'Floor' },
//         },
//       },
//       source: 'local',
//     },
//   ],
//   bathroom: [
//     // Bathroom: assets in public/rooms/bathoom (bathroom-original, bathroom-floor_mask, bathroom-wall_mask)
//     {
//       id: 'local-bathroom-mask-room',
//       filename: 'Bathroom',
//       key: 'local-bathroom-mask-room',
//       category: 'bathroom',
//       url: '/rooms/bathoom/bathroom-original.png',
//       roomConfig: {
//         background: '/rooms/bathoom/bathroom-original.png',
//         surfaces: {
//           floor: { mask: '/rooms/bathoom/bathroom-floor_mask.png', label: 'Floor' },
//           wall: { mask: '/rooms/bathoom/bathroom-wall_mask.png', label: 'Wall' },
//         },
//       },
//       source: 'local',
//     },
//   ],
// };

const LOCAL_ROOM_CONFIGS = {
  bedroom: [
    // {
    //   id: 'local-bedroom-mask-room',
    //   filename: 'Bedroom (Mask Room)',
    //   key: 'local-bedroom-mask-room',
    //   category: 'bedroom',
    //   url: '/rooms/bedroom/bedroom-2/bedroom.png',
    //   roomConfig: {
    //     background: '/rooms/bedroom/bedroom-2/bedroom.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bedroom/bedroom-2/bedroom_floor_mask.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bedroom/bedroom-2/bedroom_wall_mask.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-bedroom-1',
    //   filename: 'Bedroom-1',
    //   key: 'local-bedroom-1',
    //   category: 'bedroom',
    //   url: '/rooms/bedroom/bedroom-1/bed-room_wall-original.png',
    //   roomConfig: {
    //     background: '/rooms/bedroom/bedroom-1/bed-room_wall-original.png',
    //     surfaces: {
    //       wall: { mask: '/rooms/bedroom/bedroom-1/bed-room_wall_mask.png', label: 'Wall' },
    //       floor: { mask: '/rooms/bedroom/bedroom-1/bed-room_floor-bg.png', label: 'Floor' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-bedroom-2',
    //   filename: 'Bedroom-2',
    //   key: 'local-bedroom-2',
    //   category: 'bedroom',
    //   url: '/rooms/bedroom/bedroom-2/bed-room-2-original.png',
    //   roomConfig: {
    //     background: '/rooms/bedroom/bedroom-2/bed-room-2-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bedroom/bedroom-2/bed-room-2-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bedroom/bedroom-2/bed-room-2-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-bedroom-2",
    //   filename: "Bedroom-1",
    //   key: "local-bedroom-2",
    //   category: "bedroom",
    //   url: "/rooms/bedroom/bedroom-3/bedroom-3-original.png",
    //   roomConfig: {
    //     background: "/rooms/bedroom/bedroom-3/bedroom-3-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bedroom/bedroom-3/bedroom-3-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bedroom/bedroom-3/bedroom-3-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: 'local-bedroom-3',
    //   filename: 'Bedroom-3',
    //   key: 'local-bedroom-3',
    //   category: 'bedroom',
    //   url: '/rooms/bedroom/bedroom-4/bedroom-4-original.png',
    //   roomConfig: {
    //     background: '/rooms/bedroom/bedroom-4/bedroom-4-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bedroom/bedroom-4/bedroom-4-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bedroom/bedroom-4/bedroom-4-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-bedroom-5",
    //   filename: "Bedroom-1",
    //   key: "local-bedroom-5",
    //   category: "bedroom",
    //   url: "/rooms/bedroom/bedroom-5/bed-room-5-original.png",
    //   roomConfig: {
    //     background: "/rooms/bedroom/bedroom-5/bed-room-5-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bedroom/bedroom-5/floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bedroom/bedroom-5/wall.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-bedroom-6",
    //   filename: "Bedroom-2",
    //   key: "local-bedroom-6",
    //   category: "bedroom",
    //   url: "/rooms/bedroom/bedroom-6/bed-room-6-original.png",
    //   roomConfig: {
    //     background: "/rooms/bedroom/bedroom-6/bed-room-6-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bedroom/bedroom-6/bed-room-6-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bedroom/bedroom-6/bed-room-6-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-bedroom-7",
      filename: "Bedroom-2",
      key: "local-bedroom-7",
      category: "bedroom",
      url: "/rooms/bedroom/bedroom-7/org.png",
      roomConfig: {
        background: "/rooms/bedroom/bedroom-7/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/bedroom/bedroom-7/bedroom-7-floor-bg.png",
            label: "Floor",
          },
          // wall: {
          //   mask: "/rooms/bedroom/bedroom-6/bed-room-6-wall-bg.png",
          //   label: "Wall",
          // },
        },
      },
      source: "local",
    },

    // {
    //   id: "local-bedroom-8",
    //   filename: "Bedroom-5",
    //   key: "local-bedroom-8",
    //   category: "bedroom",
    //   url: "/rooms/bedroom/bedroom-8/org.png",
    //   roomConfig: {
    //     background: "/rooms/bedroom/bedroom-8/org.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bedroom/bedroom-8/floor.jpeg",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bedroom/bedroom-8/center.jpeg",
    //         label: "Wall",
    //       },
    //       // wallLeft: {
    //       //   mask: "/rooms/bedroom/bedroom-8/left.png",
    //       //   label: "Left Wall",
    //       // },
    //       wall: {
    //         mask: "/rooms/bedroom/bedroom-8/right_1.jpeg",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-bedroom-10",
      filename: "Bedroom-3",
      key: "local-bedroom-10",
      category: "bedroom",
      url: "/rooms/bedroom/bedroom-10/org.png",
      roomConfig: {
        background: "/rooms/bedroom/bedroom-10/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/bedroom/bedroom-10/floor.jpeg",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/bedroom/bedroom-10/center.jpeg",
            label: "Wall",
          }
        },
      },
      source: "local",
    },
    {
      id: "local-bedroom-11",
      filename: "Bedroom-4",
      key: "local-bedroom-11",
      category: "bedroom",
      url: "/rooms/bedroom/bedroom-11/org.jpeg",
      roomConfig: {
        background: "/rooms/bedroom/bedroom-11/org.jpeg",
        surfaces: {
          floor: {
            mask: "/rooms/bedroom/bedroom-11/floor.jpeg",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/bedroom/bedroom-11/center.jpeg",
            label: "Wall",
          }
        },
      },
      source: "local",
    },
  ],
  "living-room": [
    // {
    //   id: 'local-living-room',
    //   filename: 'Living-1',
    //   key: 'local-living-room',
    //   category: 'living-room',
    //   url: '/rooms/livingroom/living-2/Living-Room-original.png',
    //   roomConfig: {
    //     background: '/rooms/livingroom/living-2/Living-Room-original.png',
    //     surfaces: {
    //       wall: { mask: '/rooms/livingroom/living-2/LivingRoom.png', label: 'Wall' },
    //       floor: { mask: '/rooms/livingroom/living-2/Living Room-floor-bg.png', label: 'Floor' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-living-1',
    //   filename: 'Living-2',
    //   key: 'local-living-1',
    //   category: 'living-room',
    //   url: '/rooms/livingroom/living-1/living-room-1-original.png',
    //   roomConfig: {
    //     background: '/rooms/livingroom/living-1/living-room-1-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/livingroom/living-1/living-room-1-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/livingroom/living-1/living-room-1-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    {
      id: "local-living-3",
      filename: "Living-1",
      key: "local-living-3",
      category: "living-room",
      url: "/rooms/livingroom/living-3/org.png",
      roomConfig: {
        background: "/rooms/livingroom/living-3/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/livingroom/living-3/floor-1.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/livingroom/living-3/centre.png",
            label: "wall",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-living-4",
    //   filename: "Living-2",
    //   key: "local-living-4",
    //   category: "living-room",
    //   url: "/rooms/livingroom/living-4/living-room-4-original.png",
    //   roomConfig: {
    //     background: "/rooms/livingroom/living-4/living-room-4-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/livingroom/living-4/living-room-4-floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/livingroom/living-4/living-room-4-wall.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-living-5",
    //   filename: "Living-3 ",
    //   key: "local-living-5",
    //   category: "living-room",
    //   url: "/rooms/livingroom/living-5/living-room-5-original.png",
    //   roomConfig: {
    //     background: "/rooms/livingroom/living-5/living-room-5-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/livingroom/living-5/living-room-5-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/livingroom/living-5/living-room-5-wall-right.png",
    //         label: "Wall",
    //       },
    //       rightwall: {
    //         mask: "/rooms/livingroom/living-5/living-room-5-wall-left-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-living-6",
      filename: "Living-2",
      key: "local-living-6",
      category: "living-room",
      url: "/rooms/livingroom/livingroom-6/livingroom-6-orginal-bg.png",
      roomConfig: {
        background:
          "/rooms/livingroom/livingroom-6/livingroom-6-orginal-bg.png",
        surfaces: {
          floor: {
            mask: "/rooms/livingroom/livingroom-6/livingroom-6-floor-bg.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/livingroom/livingroom-6/livingroom-6-wall-bg.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-living-7",
    //   filename: "Living-3",
    //   key: "local-living-7",
    //   category: "living-7",
    //   url: "/rooms/livingroom/living-7/org.png",
    //   roomConfig: {
    //     background: "/rooms/livingroom/living-7/org.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/livingroom/living-7/floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/livingroom/living-7/wall.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },

    {
      id: "local-living-8",
      filename: "Living-3",
      key: "local-living-8",
      category: "living-8",
      url: "/rooms/livingroom/living-8/org.jpg",
      roomConfig: {
        background: "/rooms/livingroom/living-8/org.jpg",
        surfaces: {
          floor: {
            mask: "/rooms/livingroom/living-8/floor.jpeg",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/livingroom/living-8/wall.jpeg",
            label: "Wall",
          },
        },
      },
      source: "local",
    },


    // {
    //   id: "local-living-9",
    //   filename: "Living-4",
    //   key: "local-living-9",
    //   category: "living-9",
    //   url: "/rooms/livingroom/living-9/org.png",
    //   roomConfig: {
    //     background: "/rooms/livingroom/living-9/org.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/livingroom/living-9/floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/livingroom/living-9/center.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-living-10",
    //   filename: "Living-5",
    //   key: "local-living-10",
    //   category: "living-10",
    //   url: "/rooms/livingroom/living-10/org.jpeg",
    //   roomConfig: {
    //     background: "/rooms/livingroom/living-10/org.jpeg",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/livingroom/living-10/floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/livingroom/living-10/center.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },

    {
      id: "local-living-11",
      filename: "Living-4",
      key: "local-living-11",
      category: "living-11",
      url: "/rooms/livingroom/living-11/org.png",
      roomConfig: {
        background: "/rooms/livingroom/living-11/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/livingroom/living-11/floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/livingroom/living-11/left.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
  ],
  bathroom: [
    // {
    //   id: 'local-bathroom-1',
    //   filename: 'Bathroom 1',
    //   key: 'local-bathroom-1',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-1/bathroom-1-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-1/bathroom-1-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-1/bathroom-1-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bathoom/bathroom-1/bathroom-1-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-bathroom-2',
    //   filename: 'Bathroom 2',
    //   key: 'local-bathroom-2',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-2/bathroom-2-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-2/bathroom-2-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-2/bathroom-2-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bathoom/bathroom-2/bathroom-2-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-bathroom-3",
    //   filename: "Bathroom 1",
    //   key: "local-bathroom-3",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-3/bathroom-3-original.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-3/bathroom-3-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-3/bathroom-3-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bathoom/bathroom-3/bathroom-3-wall-bg1.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: 'local-bathroom-4',
    //   filename: 'Bathroom 4',
    //   key: 'local-bathroom-4',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-4/bathroom-4-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-4/bathroom-4-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-4/bathroom-4-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/bathoom/bathroom-4/bathroom-4-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-bathroom-5",
    //   filename: "Bathroom 2",
    //   key: "local-bathroom-5",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-5/bathroom-5-original.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-5/bathroom-5-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-5/bathroom-5-floor.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bathoom/bathroom-5/bathroom-5-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-bathroom-6",
    //   filename: "Bathroom 3",
    //   key: "local-bathroom-6",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-6/bathroom-original.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-6/bathroom-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-6/bathroom-floor_mask.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bathoom/bathroom-6/bathroom-wall_mask.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: 'local-bathroom-7',
    //   filename: 'Bathroom 4',
    //   key: 'local-bathroom-7',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-7/bathroom-7-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-7/bathroom-7-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-7/bathroom-7-floor-bg.png', label: 'Floor' },
    //       wallCenter: { mask: '/rooms/bathoom/bathroom-7/bathroom-7-wall-center.png', label: 'Center Wall' },
    //       wallLeft: { mask: '/rooms/bathoom/bathroom-7/bathroom-7-wall-left.png', label: 'Left Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-bathroom-8',
    //   filename: 'Bathroom 8',
    //   key: 'local-bathroom-8',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-8/bathroom-8-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-8/bathroom-8-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-8/bathroom-8-floor-bg.png', label: 'Floor' },
    //       wallCenter: { mask: '/rooms/bathoom/bathroom-8/bathroom-8-wall-bg.png', label: 'Center Wall' },
    //       wallLeft: { mask: '/rooms/bathoom/bathroom-8/bathroom-8-left-wall-bg.png', label: 'Left Wall' },
    //       wallRight: { mask: '/rooms/bathoom/bathroom-8/bathroom-8-right-wall-bg.png', label: 'Right Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-bathroom-9',
    //   filename: 'Bathroom 9',
    //   key: 'local-bathroom-9',
    //   category: 'bathroom',
    //   url: '/rooms/bathoom/bathroom-9/bathroom-9-original.png',
    //   roomConfig: {
    //     background: '/rooms/bathoom/bathroom-9/bathroom-9-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/bathoom/bathroom-9/bathroom-9-floor-bg.png', label: 'Floor' },
    //       wallCenter: { mask: '/rooms/bathoom/bathroom-9/bathroom-9-wall-bg.png', label: 'Center Wall' },
    //       wallLeft: { mask: '/rooms/bathoom/bathroom-9/bathroom-9-left-wall-bg.png', label: 'Left Wall' },
    //       wallRight: { mask: '/rooms/bathoom/bathroom-9/bathroom-9-right-wall-bg.png', label: 'Right Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-bathroom-11",
    //   filename: "Bathroom 4",
    //   key: "local-bathroom-11",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-11/bathroom-11-orginal-bg.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-11/bathroom-11-orginal-bg.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-11/bathroom-11-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/bathoom/bathroom-11/bathroom-11-wall-bg.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-11/bathroom-11-left-bg.png",
    //         label: "Left Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-bathroom-10",
    //   filename: "Bathroom 5",
    //   key: "local-bathroom-10",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-10/bathroom-10-orginal.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-10/bathroom-10-orginal.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-10/bathroom-10-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/bathoom/bathroom-10/bathroom-10-wall-bg.png",
    //         label: "Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-10/bathroom-10-left-wall.png",
    //         label: "Left Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },

    // {
    //   id: "local-bathroom-12",
    //   filename: "bathroom-12",
    //   key: "bathroom-12",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-12/org.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-12/org.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-12/floor_1.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/bathoom/bathroom-12/center.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-12/left.png",
    //         label: "Left Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/bathoom/bathroom-12/right-1.png",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-bathroom-13",
    //   filename: "bathroom-13",
    //   key: "bathroom-13",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-13/org.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-13/org.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-13/floor_1.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/bathoom/bathroom-13/center_2.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-13/left.png",
    //         label: "Left Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/bathoom/bathroom-13/right-1.png",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-bathroom-14",
    //   filename: "bathroom-14",
    //   key: "bathroom-14",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-14/org.jpeg",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-14/org.jpeg",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-14/floor-1.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/bathoom/bathroom-14/center-1.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-14/left.png",
    //         label: "Left Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/bathoom/bathroom-14/right.png",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },

    // {
    //   id: "local-bathroom-15",
    //   filename: "bathroom-15",
    //   key: "bathroom-15",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-15/1.png",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-15/1.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-15/Floor.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/bathoom/bathroom-15/Centre.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-15/Left_Side.png",
    //         label: "Left Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/bathoom/bathroom-15/Right_Side.png",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-bathroom-16",
      filename: "bathroom-1",
      key: "bathroom-16",
      category: "bathroom",
      url: "/rooms/bathoom/bathroom-16/org.png",
      roomConfig: {
        background: "/rooms/bathoom/bathroom-16/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/bathoom/bathroom-16/floor.png",
            label: "Floor",
          },
          wallCenter: {
            mask: "/rooms/bathoom/bathroom-16/center.png",
            label: "Center Wall",
          },
          wallLeft: {
            mask: "/rooms/bathoom/bathroom-16/left.png",
            label: "Left Wall",
          },
          wallRight: {
            mask: "/rooms/bathoom/bathroom-16/right.png",
            label: "Right Wall",
          },
        },
      },
      source: "local",
    },

    {
      id: "local-bathroom-17",
      filename: "bathroom-2",
      key: "bathroom-17",
      category: "bathroom",
      url: "/rooms/bathoom/bathroom-17/org.png",
      roomConfig: {
        background: "/rooms/bathoom/bathroom-17/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/bathoom/bathroom-17/floor.png",
            label: "Floor",
          },
          wallCenter: {
            mask: "/rooms/bathoom/bathroom-17/center.jpeg",
            label: "Center Wall",
          },
          wallLeft: {
            mask: "/rooms/bathoom/bathroom-17/left.png",
            label: "Left Wall",
          },
          wallRight: {
            mask: "/rooms/bathoom/bathroom-17/right.png",
            label: "Right Wall",
          },
        },
      },
      source: "local",
    },

    // {
    //   id: "local-bathroom-18",
    //   filename: "bathroom-3",
    //   key: "bathroom-18",
    //   category: "bathroom",
    //   url: "/rooms/bathoom/bathroom-18/org.jpeg",
    //   roomConfig: {
    //     background: "/rooms/bathoom/bathroom-18/org.jpeg",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/bathoom/bathroom-18/floor.png",
    //         label: "Floor",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/bathoom/bathroom-18/leftwall.jpeg",
    //         label: "Left Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/bathoom/bathroom-18/rightwall.jpeg",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
  ],
  commercial: [
    // {
    //   id: "local-commercial-1",
    //   filename: "Commercial-1",
    //   key: "local-commercial-1",
    //   category: "commercial",
    //   url: "/rooms/commercial/commercial-1/commerical-1-original.png",
    //   roomConfig: {
    //     background: "/rooms/commercial/commercial-1/commerical-1-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/commercial/commercial-1/commerical-1-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wallCenter: {
    //         mask: "/rooms/commercial/commercial-1/commerical-1-wall-center.png",
    //         label: "Center Wall",
    //       },
    //       wallRight: {
    //         mask: "/rooms/commercial/commercial-1/commerical-1-wall-right.png",
    //         label: "Right Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-commercial-2",
    //   filename: "Commercial-2",
    //   key: "local-commercial-2",
    //   category: "commercial",
    //   url: "/rooms/commercial/commercial-2/commerical-2-original.png",
    //   roomConfig: {
    //     background: "/rooms/commercial/commercial-2/commerical-2-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/commercial/commercial-2/commerical-2-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/commercial/commercial-2/commerical-2-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-commercial-3",
      filename: "Commercial-1",
      key: "local-commercial-3",
      category: "commercial",
      url: "/rooms/commercial/commercial-3/org_7.jpeg",
      roomConfig: {
        background: "/rooms/commercial/commercial-3/org_7.jpeg",
        surfaces: {
          floor: {
            mask: "/rooms/commercial/commercial-3/commercial-3-floor-bg.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/commercial/commercial-3/commercial-3-wall-bg.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-commercial-4",
    //   filename: "Commercial-2",
    //   key: "local-commercial-4",
    //   category: "commercial",
    //   url: "/rooms/commercial/commercial-4/commercial-4-original.png",
    //   roomConfig: {
    //     background: "/rooms/commercial/commercial-4/commercial-4-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/commercial/commercial-4/commercial-4-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/commercial/commercial-4/commercial-4-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-commercial-5",
      filename: "Commercial-2",
      key: "local-commercial-5",
      category: "commercial",
      url: "/rooms/commercial/commercial-5/org.png",
      roomConfig: {
        background: "/rooms/commercial/commercial-5/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/commercial/commercial-5/commercial-5-floor-bg.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/commercial/commercial-5/commercial-5-wall-bg.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
  ],
  // elevation: [
  //   {
  //     id: "local-elevation-1",
  //     filename: "Elevation-1",
  //     key: "local-elevation-1",
  //     category: "elevation",
  //     url: "/rooms/elevation/elevation-1/elevation-1-original.png",
  //     roomConfig: {
  //       background: "/rooms/elevation/elevation-1/elevation-1-original.png",
  //       surfaces: {
  //         wall: {
  //           mask: "/rooms/elevation/elevation-1/elevation-1-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  //   // {
  //   //   id: 'local-elevation-2',
  //   //   filename: 'Elevation-2',
  //   //   key: 'local-elevation-2',
  //   //   category: 'elevation',
  //   //   url: '/rooms/elevation/elevation-2/elevation-2-original.png',
  //   //   roomConfig: {
  //   //     background: '/rooms/elevation/elevation-2/elevation-2-original.png',
  //   //     surfaces: {
  //   //       wall: { mask: '/rooms/elevation/elevation-2/elevation-2-wall-bg.png', label: 'Wall' },
  //   //     },
  //   //   },
  //   //   source: 'local',
  //   // },
  //   // {
  //   //   id: 'local-elevation-3',
  //   //   filename: 'Elevation-3',
  //   //   key: 'local-elevation-3',
  //   //   category: 'elevation',
  //   //   url: '/rooms/elevation/elevation-3/elevation-3-original.png',
  //   //   roomConfig: {
  //   //     background: '/rooms/elevation/elevation-3/elevation-3-original.png',
  //   //     surfaces: {
  //   //       wall: { mask: '/rooms/elevation/elevation-3/elevation-3-wall-bg.png', label: 'Wall' },
  //   //     },
  //   //   },
  //   //   source: 'local',
  //   // },
  //   {
  //     id: "local-elevation-4",
  //     filename: "Elevation-4",
  //     key: "local-elevation-4",
  //     category: "elevation",
  //     url: "/rooms/elevation/elevation-4/elevation-4-original.png",
  //     roomConfig: {
  //       background: "/rooms/elevation/elevation-4/elevation-4-original.png",
  //       surfaces: {
  //         wall: {
  //           mask: "/rooms/elevation/elevation-4/elevation-4-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  //   {
  //     id: "local-elevation-5",
  //     filename: "Elevation-5",
  //     key: "local-elevation-5",
  //     category: "elevation",
  //     url: "/rooms/elevation/elevation-5/elevation-5-original.png",
  //     roomConfig: {
  //       background: "/rooms/elevation/elevation-5/elevation-5-original.png",
  //       surfaces: {
  //         wall: {
  //           mask: "/rooms/elevation/elevation-5/elevation-5-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  // ],
  kitchen: [
    // {
    //   id: "local-kitchen-1",
    //   filename: "Kitchen-1",
    //   key: "local-kitchen-1",
    //   category: "kitchen",
    //   url: "/rooms/kitchen/kitchen-1/kitchen-1-original.png",
    //   roomConfig: {
    //     background: "/rooms/kitchen/kitchen-1/kitchen-1-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/kitchen/kitchen-1/kitchen-1-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/kitchen/kitchen-1/kitchen-1-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-kitchen-2",
    //   filename: "Kitchen-2",
    //   key: "local-kitchen-2",
    //   category: "kitchen",
    //   url: "/rooms/kitchen/kitchen-2/kitchen-2-original.png",
    //   roomConfig: {
    //     background: "/rooms/kitchen/kitchen-2/kitchen-2-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/kitchen/kitchen-2/kitchen-2-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/kitchen/kitchen-2/kitchen-2-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-kitchen-3",
      filename: "Kitchen-1",
      key: "local-kitchen-3",
      category: "kitchen",
      url: "/rooms/kitchen/kitchen-3/kitchen-3-original.png",
      roomConfig: {
        background: "/rooms/kitchen/kitchen-3/kitchen-3-original.png",
        surfaces: {
          floor: {
            mask: "/rooms/kitchen/kitchen-3/kitchen-3-floor-bg.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/kitchen/kitchen-3/kitchen-3-wall-bg.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-kitchen-4",
    //   filename: "Kitchen-4",
    //   key: "local-kitchen-4",
    //   category: "kitchen",
    //   url: "/rooms/kitchen/kitchen-4/kitchen-4-original.png",
    //   roomConfig: {
    //     background: "/rooms/kitchen/kitchen-4/kitchen-4-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/kitchen/kitchen-4/kitchen-4-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/kitchen/kitchen-4/kitchen-4-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: 'local-kitchen-5',
    //   filename: 'Kitchen-5',
    //   key: 'local-kitchen-5',
    //   category: 'kitchen',
    //   url: '/rooms/kitchen/kitchen-5/kitchen-5-original.png',
    //   roomConfig: {
    //     background: '/rooms/kitchen/kitchen-5/kitchen-5-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/kitchen/kitchen-5/kitchen-5-floor-bg.png', label: 'Floor' },
    //       wall: { mask: '/rooms/kitchen/kitchen-5/kitchen-5-wall-bg.png', label: 'Wall' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: "local-kitchen-6",
    //   filename: "Kitchen 6",
    //   key: "local-kitchen-6",
    //   category: "kitchen",
    //   url: "/rooms/kitchen/kitchen-6/kitchen-6-orginall-bg.png",
    //   roomConfig: {
    //     background: "/rooms/kitchen/kitchen-6/kitchen-6-orginall-bg.png",
    //     surfaces: {
    //       wallCenter: {
    //         mask: "/rooms/kitchen/kitchen-6/kitchen-6-wall-bg.png",
    //         label: "Center Wall",
    //       },
    //       wallLeft: {
    //         mask: "/rooms/kitchen/kitchen-6/kitchen-6-left-wall-bg.png",
    //         label: "Left Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-kitchen-7",
    //   filename: "Kitchen-5",
    //   key: "local-kitchen-7",
    //   category: "kitchen",
    //   url: "/rooms/kitchen/kitchen-7/kitchen-7-orginal-bg.png",
    //   roomConfig: {
    //     background: "/rooms/kitchen/kitchen-7/kitchen-7-orginal-bg.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/kitchen/kitchen-7/kitchen-7-floor-bg.png",
    //         label: "Floor",
    //       },
    //       wall: {
    //         mask: "/rooms/kitchen/kitchen-7/kitchen-6-wall-bg.png",
    //         label: "Wall",
    //       },
    //     },
    //   },
    //   source: "local",
    // },

    {
      id: "local-kitchen-8",
      filename: "Kitchen-2",
      key: "local-kitchen-8",
      category: "kitchen",
      url: "/rooms/kitchen/kitchen-8/org_1.png",
      roomConfig: {
        background: "/rooms/kitchen/kitchen-8/org_1.png",
        surfaces: {
          floor: {
            mask: "/rooms/kitchen/kitchen-8/floor.jpeg",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/kitchen/kitchen-8/wall.jpeg",
            label: "Wall",
          },
        },
      },
      source: "local",
    },

    {
      id: "local-kitchen-9",
      filename: "Kitchen-3",
      key: "local-kitchen-9",
      category: "kitchen",
      url: "/rooms/kitchen/kitchen-9/org.png",
      roomConfig: {
        background: "/rooms/kitchen/kitchen-9/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/kitchen/kitchen-9/floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/kitchen/kitchen-9/wall.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
  ],
  // outdoor: [
  //   {
  //     id: "local-outdoor-1",
  //     filename: "Outdoor-1",
  //     key: "local-outdoor-1",
  //     category: "outdoor",
  //     url: "/rooms/outdoor/outdoor-1/outdoor-1-original.png",
  //     roomConfig: {
  //       background: "/rooms/outdoor/outdoor-1/outdoor-1-original.png",
  //       surfaces: {
  //         floor: {
  //           mask: "/rooms/outdoor/outdoor-1/outdoor-1-floor-bg.png",
  //           label: "Floor",
  //         },
  //         wall: {
  //           mask: "/rooms/outdoor/outdoor-1/outdoor-1-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  //   {
  //     id: "local-outdoor-2",
  //     filename: "Outdoor-2",
  //     key: "local-outdoor-2",
  //     category: "outdoor",
  //     url: "/rooms/outdoor/outdoor-2/outdoor-2-original.png",
  //     roomConfig: {
  //       background: "/rooms/outdoor/outdoor-2/outdoor-2-original.png",
  //       surfaces: {
  //         floor: {
  //           mask: "/rooms/outdoor/outdoor-2/outdoor-2-floor-bg.png",
  //           label: "Floor",
  //         },
  //         wall: {
  //           mask: "/rooms/outdoor/outdoor-2/outdoor-2-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  //   {
  //     id: "local-outdoor-3",
  //     filename: "Outdoor-3",
  //     key: "local-outdoor-3",
  //     category: "outdoor",
  //     url: "/rooms/outdoor/outdoor-3/outdoor-3-original.png",
  //     roomConfig: {
  //       background: "/rooms/outdoor/outdoor-3/outdoor-3-original.png",
  //       surfaces: {
  //         floor: {
  //           mask: "/rooms/outdoor/outdoor-3/outdoor-3-floor-bg.png",
  //           label: "Floor",
  //         },
  //         wall: {
  //           mask: "/rooms/outdoor/outdoor-3/outdoor-3-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  //   // {
  //   //   id: 'local-outdoor-4',
  //   //   filename: 'Outdoor-4',
  //   //   key: 'local-outdoor-4',
  //   //   category: 'outdoor',
  //   //   url: '/rooms/outdoor/outdoor-4/outdoor-4-original.png',
  //   //   roomConfig: {
  //   //     background: '/rooms/outdoor/outdoor-4/outdoor-4-original.png',
  //   //     surfaces: {
  //   //       floor: { mask: '/rooms/outdoor/outdoor-4/outdoor-4-floor-bg.png', label: 'Floor' },
  //   //       wall: { mask: '/rooms/outdoor/outdoor-4/outdoor-4-wall-bg.png', label: 'Wall' },
  //   //     },
  //   //   },
  //   //   source: 'local',
  //   // },
  //   {
  //     id: "local-outdoor-5",
  //     filename: "Outdoor-5",
  //     key: "local-outdoor-5",
  //     category: "outdoor",
  //     url: "/rooms/outdoor/outdoor-5/outdoor-5-original.png",
  //     roomConfig: {
  //       background: "/rooms/outdoor/outdoor-5/outdoor-5-original.png",
  //       surfaces: {
  //         floor: {
  //           mask: "/rooms/outdoor/outdoor-5/outdoor-5-floor-bg.png",
  //           label: "Floor",
  //         },
  //         wall: {
  //           mask: "/rooms/outdoor/outdoor-5/outdoor-5-wall-bg.png",
  //           label: "Wall",
  //         },
  //       },
  //     },
  //     source: "local",
  //   },
  // ],
  portico: [
    // {
    //   id: "local-portico-1",
    //   filename: "Portico-1",
    //   key: "local-portico-1",
    //   category: "portico",
    //   url: "/rooms/portico/portico-1/portico-1-original.png",
    //   roomConfig: {
    //     background: "/rooms/portico/portico-1/portico-1-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/portico/portico-1/portico-1-floor-bg.png",
    //         label: "Floor",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-portico-2",
    //   filename: "Portico-2",
    //   key: "local-portico-2",
    //   category: "portico",
    //   url: "/rooms/portico/portico-2/portico-2-original.png",
    //   roomConfig: {
    //     background: "/rooms/portico/portico-2/portico-2-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/portico/portico-2/portico-2-floor-bg.png",
    //         label: "Floor",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-portico-3",
    //   filename: "Portico-3",
    //   key: "local-portico-3",
    //   category: "portico",
    //   url: "/rooms/portico/portico-3/portico-3-original.png",
    //   roomConfig: {
    //     background: "/rooms/portico/portico-3/portico-3-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/portico/portico-3/portico-3-floor-bg.png",
    //         label: "Floor",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: 'local-portico-4',
    //   filename: 'Portico-4',
    //   key: 'local-portico-4',
    //   category: 'portico',
    //   url: '/rooms/portico/portico-4/portico-4-original.png',
    //   roomConfig: {
    //     background: '/rooms/portico/portico-4/portico-4-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/portico/portico-4/portico-4-floor-bg.png', label: 'Floor' },
    //     },
    //   },
    //   source: 'local',
    // },
    // {
    //   id: 'local-portico-5',
    //   filename: 'Portico-5',
    //   key: 'local-portico-5',
    //   category: 'portico',
    //   url: '/rooms/portico/portico-5/portico-5-original.png',
    //   roomConfig: {
    //     background: '/rooms/portico/portico-5/portico-5-original.png',
    //     surfaces: {
    //       floor: { mask: '/rooms/portico/portico-5/portico-5-floor-bg.png', label: 'Floor' },
    //     },
    //   },
    //   source: 'local',
    // },
    {
      id: "local-portico-6",
      filename: "Portico-1",
      key: "local-portico-6",
      category: "portico",
      url: "/rooms/portico/portico-6/portico-6-original.png",
      roomConfig: {
        background: "/rooms/portico/portico-6/portico-6-original.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-6/portico-6-floor.png",
            label: "Floor",
          },
        },
      },
      source: "local",
    },
    {
      id: "local-portico-7",
      filename: "Portico-2",
      key: "local-portico-7",
      category: "portico",
      url: "/rooms/portico/portico-7/portico-7-original.png",
      roomConfig: {
        background: "/rooms/portico/portico-7/portico-7-original.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-7/portico-7-floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/portico/portico-7/portico-7-wall.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },

    {
      id: "local-portico-8",
      filename: "Portico-3",
      key: "local-portico-8",
      category: "portico",
      url: "/rooms/portico/portico-8/org.png",
      roomConfig: {
        background: "/rooms/portico/portico-8/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-8/floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/portico/portico-8/wall.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },
    {
      id: "local-portico-9",
      filename: "Portico-4",
      key: "local-portico-9",
      category: "portico",
      url: "/rooms/portico/portico-9/org.png",
      roomConfig: {
        background: "/rooms/portico/portico-9/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-9/floor.png",
            label: "Floor",
          }
        },
      },
      source: "local",
    },
    {
      id: "local-portico-10",
      filename: "Portico-5",
      key: "local-portico-10",
      category: "portico",
      url: "/rooms/portico/portico-10/org.png",
      roomConfig: {
        background: "/rooms/portico/portico-10/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-10/floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/portico/portico-10/wall.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },

    {
      id: "local-portico-11",
      filename: "Portico-6",
      key: "local-portico-11",
      category: "portico",
      url: "/rooms/portico/portico-11/org.png",
      roomConfig: {
        background: "/rooms/portico/portico-11/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-11/floor.png",
            label: "Floor",
          },
          wall: {
            mask: "/rooms/portico/portico-11/wall.png",
            label: "Wall",
          },
        },
      },
      source: "local",
    },

    {
      id: "local-portico-12",
      filename: "Portico-7",
      key: "local-portico-12",
      category: "portico",
      url: "/rooms/portico/portico-12/org.png",
      roomConfig: {
        background: "/rooms/portico/portico-12/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/portico/portico-12/floor.png",
            label: "Floor",
          }
        },
      },
      source: "local",
    },
  ],
  staircase: [
    {
      id: "local-staircase-1",
      filename: "Staircase-1",
      key: "local-staircase-1",
      category: "staircase",
      url: "/rooms/staircase/staircase-1/org.png",
      roomConfig: {
        background: "/rooms/staircase/staircase-1/org.png",
        surfaces: {
          floor: {
            mask: "/rooms/staircase/staircase-1/floor_1.png",
            label: "Floor",
          },
          steps: {
            mask: "/rooms/staircase/staircase-1/steps.png",
            label: "Steps",
          },
          riser: {
            mask: "/rooms/staircase/staircase-1/riser_1.png",
            label: "Riser",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-staircase-2",
    //   filename: "Staircase-2",
    //   key: "local-staircase-2",
    //   category: "staircase",
    //   url: "/rooms/staircase/staircase-2/step-riser-2-original.png",
    //   roomConfig: {
    //     background: "/rooms/staircase/staircase-2/step-riser-2-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/staircase/staircase-2/step-riser-2-floor-bg.png",
    //         label: "Floor",
    //       },
    //       steps: {
    //         mask: "/rooms/staircase/staircase-2/step-riser-2-steps.png",
    //         label: "Steps",
    //       },
    //       riser: {
    //         mask: "/rooms/staircase/staircase-2/step-riser-2-rise.png",
    //         label: "Riser",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    {
      id: "local-staircase-3",
      filename: "Staircase-2",
      key: "local-staircase-3",
      category: "staircase",
      url: "/rooms/staircase/staircase-3/steps-3-original.png",
      roomConfig: {
        background: "/rooms/staircase/staircase-3/steps-3-original.png",
        surfaces: {
          floor: {
            mask: "/rooms/staircase/staircase-3/floor.jpeg",
            label: "Floor",
          },
          steps: {
            mask: "/rooms/staircase/staircase-3/steps.jpeg",
            label: "Steps",
          },
          riser: {
            mask: "/rooms/staircase/staircase-3/riser.jpeg",
            label: "Riser",
          },
        },
      },
      source: "local",
    },
    // {
    //   id: "local-staircase-4",
    //   filename: "Staircase-4",
    //   key: "local-staircase-4",
    //   category: "staircase",
    //   url: "/rooms/staircase/staircase-4/steps-4-original.png",
    //   roomConfig: {
    //     background: "/rooms/staircase/staircase-4/steps-4-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/staircase/staircase-4/steps-4-floor-bg.png",
    //         label: "Floor",
    //       },
    //       steps: {
    //         mask: "/rooms/staircase/staircase-4/steps-4-step-bg.png",
    //         label: "Steps",
    //       },
    //       riser: {
    //         mask: "/rooms/staircase/staircase-4/steps-4-rise-bg.png",
    //         label: "Riser",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
    // {
    //   id: "local-staircase-5",
    //   filename: "Staircase-3",
    //   key: "local-staircase-5",
    //   category: "staircase",
    //   url: "/rooms/staircase/staircase-5/steps-5-original.png",
    //   roomConfig: {
    //     background: "/rooms/staircase/staircase-5/steps-5-original.png",
    //     surfaces: {
    //       floor: {
    //         mask: "/rooms/staircase/staircase-5/steps-5-floor-bg.png",
    //         label: "Floor",
    //       },
    //       steps: {
    //         mask: "/rooms/staircase/staircase-5/steps-5-step-bg.png",
    //         label: "Steps",
    //       },
    //       riser: {
    //         mask: "/rooms/staircase/staircase-5/steps-5-rise-bg.png",
    //         label: "Riser",
    //       },
    //     },
    //   },
    //   source: "local",
    // },
  ],
};

const normalizeSurface = (surface) => {
  const raw = `${surface?.id || ""} ${surface?.label || ""} ${surface?.type || ""
    }`.toLowerCase();
  let type = "wall";
  if (raw.includes("floor")) type = "floor";
  else if (raw.includes("right")) type = "rightWall";
  else if (raw.includes("left")) type = "leftWall";
  else if (raw.includes("back")) type = "backWall";
  else if (raw.includes("main")) type = "mainWall";
  return {
    ...surface,
    type,
    label:
      surface?.label ||
      (type === "floor"
        ? "Floor"
        : type === "rightWall"
          ? "Right Wall"
          : type === "leftWall"
            ? "Left Wall"
            : type === "backWall"
              ? "Back Wall"
              : type === "mainWall"
                ? "Main Wall"
                : "Wall"),
  };
};

const labelCategory = (category) =>
  category
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");

const toRoomListLabel = (slug) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const loadLocalRoomsFromJsonByCategory = async (category) => {
  if (LOCAL_JSON_ROOMS_CACHE.has(category)) {
    return LOCAL_JSON_ROOMS_CACHE.get(category);
  }

  const rooms = LOCAL_ROOM_CONFIGS[category] || [];
  console.log("rooms", rooms);
  LOCAL_JSON_ROOMS_CACHE.set(category, rooms);

  return rooms;
};

const designsEqual = (d1, d2) => {
  if (!d1 || !d2) return d1 === d2;
  if (d1.length !== d2.length) return false;
  return d1.every((d, i) => {
    const other = d2[i];
    return (d?._id || d?.id) === (other?._id || other?.id) && d?.image === other?.image;
  });
};

const settingsEqual = (s1, s2) => {
  if (!s1 || !s2) return s1 === s2;
  return (
    s1.layout === s2.layout &&
    s1.groutSize === s2.groutSize &&
    s1.groutColor === s2.groutColor &&
    s1.rotationDeg === s2.rotationDeg &&
    s1.solidColor === s2.solidColor &&
    s1.rowCount === s2.rowCount &&
    s1.columnCount === s2.columnCount &&
    s1.wallMaxTileCourses === s2.wallMaxTileCourses &&
    s1.wallSkipBottomCourses === s2.wallSkipBottomCourses &&
    s1.singlePatternMode === s2.singlePatternMode &&
    JSON.stringify(s1.tileSpans || {}) === JSON.stringify(s2.tileSpans || {})
  );
};

const RoomCanvasViewCommercial = () => {
  const { logout: contextLogout, guestSessionExpiry, settings } = useApp();
  const isDark = (settings?.theme || 'dark') === 'dark';
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const authUser = useAppSelector((s) => s.auth.user);
  const isSuperAdmin = authUser?.role === "superAdmin";
  const isAdmin = authUser?.role === "admin";
  const isAdminOrSuper = isSuperAdmin || isAdmin;
  const isGuest = authUser == null || authUser?.role === "guest";

  const [guestTimeLeft, setGuestTimeLeft] = useState(null);

  useEffect(() => {
    if (!isGuest || !guestSessionExpiry) {
      setGuestTimeLeft(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, guestSessionExpiry - Date.now());
      setGuestTimeLeft(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isGuest, guestSessionExpiry]);

  const handleLogout = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) { }
    dispatch(logoutAction());
    contextLogout();
    toastSuccess(`Signed out. See you soon!`);
    navigate("/login", { replace: true });
  };

  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState("living-room");
  const [roomImages, setRoomImages] = useState([]);
  const [roomImageUrl, setRoomImageUrl] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingRoomId, setDeletingRoomId] = useState(null);
  const [psdBuffer, setPsdBuffer] = useState(null);
  const [roomConfig, setRoomConfig] = useState(null);

  const [surfaces, setSurfaces] = useState([]);
  const [selectedSurfaceIds, setSelectedSurfaceIds] = useState([]);
  const [activeSurfaceId, setActiveSurfaceId] = useState(null);
  const [hoveredSurfaceId, setHoveredSurfaceId] = useState(null);
  const [surfaceDesignState, setSurfaceDesignState] = useState({});

  const [selectedTile, setSelectedTile] = useState(null);
  const [selectedDesigns, setSelectedDesigns] = useState([]);
  const [tileSettings, setTileSettings] = useState(INITIAL_SETTINGS);
  const [reflectionEnabled, setReflectionEnabled] = useState(true);
  const [designModalOpen, setDesignModalOpen] = useState(false);
  const [downloading4K, setDownloading4K] = useState(false);
  const [controlPanelOpen, setControlPanelOpen] = useState(false);
  const [uploadPopupOpen, setUploadPopupOpen] = useState(false);
  const [roomSelectorCollapsed, setRoomSelectorCollapsed] = useState(false);
  const [sideTab, setSideTab] = useState("design");

  const [tileLibrary, setTileLibrary] = useState([]);
  const [tileLoading, setTileLoading] = useState(false);
  const [tileFilter, setTileFilter] = useState({
    size: "all",
    search: "",
    finish: "all",
  });
  const [tilePickerMode, setTilePickerMode] = useState(
    DEFAULT_TILE_PICKER_MODE,
  );
  const [roleFeatures, setRoleFeatures] = useState({
    admin: { canUploadTiles: true, canDeleteOwnTiles: true },
    user: { canUploadTiles: true, canDeleteOwnTiles: true },
  });

  // User tile upload (per-login)
  const uploadTileFileInputRef = useRef(null);
  const [uploadTileName, setUploadTileName] = useState("");
  const [uploadTileSurfaceType, setUploadTileSurfaceType] = useState("wall");
  const [uploadTileFile, setUploadTileFile] = useState(null);
  const [uploadTileCustomWidth, setUploadTileCustomWidth] = useState(300);
  const [uploadTileCustomHeight, setUploadTileCustomHeight] = useState(450);
  const [uploadTileSizeKey, setUploadTileSizeKey] = useState("300 × 450 mm");
  const [uploadingTile, setUploadingTile] = useState(false);

  const [windowWidth, setWindowWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1200
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isSmallScreen = windowWidth < 1024;
  const isMobile = windowWidth < 640;

  const [mobileModal, setMobileModal] = useState(null);
  const [favorites, setFavorites] = useState(() => new Set());

  const toggleFavorite = useCallback((id) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Handle two-tier back navigation:
  // Level 2 (Tile/Surface selected & designing): Back returns to Change Room view (opens room selector)
  // Level 1 (Change Room / Room Selector view): Back navigates to Dashboard
  const handleBackToChangeRoomOrDashboard = useCallback(() => {
    if (isSmallScreen) {
      if (mobileModal === "rooms") {
        setMobileModal(null);
        navigate("/dashboard");
        return;
      }
      if (mobileModal) {
        setMobileModal("rooms");
        return;
      }
      if (activeSurfaceId || selectedDesigns.length > 0) {
        setMobileModal("rooms");
        return;
      }
      navigate("/dashboard");
      return;
    }

    // Desktop:
    if (roomSelectorCollapsed || controlPanelOpen) {
      setRoomSelectorCollapsed(false);
      setControlPanelOpen(false);
      return;
    }

    navigate("/dashboard");
  }, [
    isSmallScreen,
    mobileModal,
    roomSelectorCollapsed,
    controlPanelOpen,
    activeSurfaceId,
    selectedDesigns.length,
    navigate,
  ]);

  const [savingExport, setSavingExport] = useState(false);
  const [exportUrl, setExportUrl] = useState(null);

  const [canvasRect, setCanvasRect] = useState({ width: 1, height: 1 });
  const [canvasOffset, setCanvasOffset] = useState({ left: 0, top: 0 });
  const [imageSize, setImageSize] = useState({ width: 1, height: 1 });

  const [isCompareMode, setIsCompareMode] = useState(false);
  const [compareDividerPercent, setCompareDividerPercent] = useState(50);
  const [compareDesignDataUrl, setCompareDesignDataUrl] = useState(null);
  const compareContainerRef = useRef(null);
  const compareOverlayImgRef = useRef(null);
  const compareHandleRef = useRef(null);
  const desktopCompareOverlayImgRef = useRef(null);
  const desktopCompareHandleRef = useRef(null);
  const isDraggingCompareRef = useRef(false);
  const lastComparePctRef = useRef(50);

  const engineRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const patternRequestIdRef = useRef(0);
  const appliedStateRef = useRef({});
  const roomFetchRequestIdRef = useRef(0);
  const pendingFirstApplyRef = useRef(null);
  const selectedRoomRef = useRef(selectedRoom);
  const roomImageUrlRef = useRef(roomImageUrl);

  const selectedSurfaceType = useMemo(() => {
    const active = surfaces.find((s) => s.id === activeSurfaceId);
    if (!active?.type) return "floor";
    return active.type === "floor" ? "floor" : "wall";
  }, [surfaces, activeSurfaceId]);

  useEffect(() => {
    selectedRoomRef.current = selectedRoom;
  }, [selectedRoom]);

  useEffect(() => {
    roomImageUrlRef.current = roomImageUrl;
  }, [roomImageUrl]);

  // If user switches to a non-wall surface, auto-exit Paint tab
  useEffect(() => {
    if (selectedSurfaceType !== "wall" && sideTab === "paint") {
      setSideTab("design");
    }
  }, [selectedSurfaceType, sideTab]);

  const refreshCategories = useCallback(async () => {
    const localCategories = Array.from(
      new Set([
        ...Object.keys(LOCAL_ROOM_CONFIGS),
        ...Object.keys(LOCAL_ROOM_CATEGORY_PATHS),
      ]),
    );
    const filterHiddenCategories = (list) =>
      Array.isArray(list)
        ? list.filter((cat) => !HIDDEN_ROOM_CATEGORIES.has(cat))
        : [];
    try {
      const data = await getRoomCategories();
      const apiCategories = filterHiddenCategories(data);
      const defaultCategories = filterHiddenCategories(DEFAULT_CATEGORIES);
      const visibleLocalCategories = filterHiddenCategories(localCategories);
      const next = Array.from(
        new Set([
          ...(apiCategories.length ? apiCategories : defaultCategories),
          ...visibleLocalCategories,
        ]),
      );
      setCategories(next);
      if (!next.includes(activeCategory)) setActiveCategory(next[0]);
    } catch {
      const defaultCategories = filterHiddenCategories(DEFAULT_CATEGORIES);
      const visibleLocalCategories = filterHiddenCategories(localCategories);
      setCategories(
        Array.from(new Set([...defaultCategories, ...visibleLocalCategories])),
      );
    }
  }, [activeCategory]);

  const refreshRoomsByCategory = useCallback(async (category) => {
    const staticLocalRooms = LOCAL_ROOM_CONFIGS[category] || [];
    const requestId = ++roomFetchRequestIdRef.current;
    setLoading(true);
    setRoomImages(staticLocalRooms);

    const pickSelectedRoom = (rooms) => {
      const currentSelected = selectedRoomRef.current;
      const selectedKey =
        currentSelected?.id ||
        currentSelected?.key ||
        currentSelected?.filename;
      return (
        rooms.find(
          (room) => (room.id || room.key || room.filename) === selectedKey,
        ) || null
      );
    };

    try {
      const jsonLocalRooms = await loadLocalRoomsFromJsonByCategory(category);
      if (requestId !== roomFetchRequestIdRef.current) return;
      const list = await getRoomImageListByCategory(category);
      if (requestId !== roomFetchRequestIdRef.current) return;
      const apiRooms = (Array.isArray(list) ? list : []).map((item) => ({
        id: item.id || null,
        filename: item.filename || item.key || "room",
        key: item.key || item.filename,
        category: item.category || category,
        url: item.url || getRoomImageUrl(item),
        canDelete: item.canDelete ?? false,
      }));
      const seen = new Set();
      const normalized = [
        ...jsonLocalRooms,
        ...staticLocalRooms,
        ...apiRooms,
      ].filter((room) => {
        const roomKey = room.id || room.key || room.filename;
        if (!roomKey || seen.has(roomKey)) return false;
        seen.add(roomKey);
        return true;
      });
      setRoomImages(normalized);
      const foundSelected = pickSelectedRoom(normalized);
      if (foundSelected) {
        setSelectedRoom(foundSelected);
        setRoomConfig(foundSelected.roomConfig || null);
        setRoomImageUrl(foundSelected.url);
      } else if (normalized[0]) {
        setSelectedRoom(normalized[0]);
        setRoomConfig(normalized[0].roomConfig || null);
        setRoomImageUrl(normalized[0].url);
      } else {
        setSelectedRoom(null);
        setRoomConfig(null);
        setRoomImageUrl(null);
      }
    } catch {
      if (requestId !== roomFetchRequestIdRef.current) return;
      const jsonLocalRooms = await loadLocalRoomsFromJsonByCategory(category);
      const fallbackLocalRooms = [...jsonLocalRooms, ...staticLocalRooms];
      setRoomImages(fallbackLocalRooms);
      const foundSelected = pickSelectedRoom(fallbackLocalRooms);
      if (foundSelected) {
        setSelectedRoom(foundSelected);
        setRoomConfig(foundSelected.roomConfig || null);
        setRoomImageUrl(foundSelected.url);
      } else if (fallbackLocalRooms[0]) {
        setSelectedRoom(fallbackLocalRooms[0]);
        setRoomConfig(fallbackLocalRooms[0].roomConfig || null);
        setRoomImageUrl(fallbackLocalRooms[0].url);
      } else {
        setSelectedRoom(null);
        setRoomConfig(null);
        setRoomImageUrl(null);
      }
    } finally {
      if (requestId === roomFetchRequestIdRef.current) setLoading(false);
    }
  }, []);

  const refreshTiles = useCallback(async () => {
    setTileLoading(true);
    try {
      const items = await getVisualizerTiles();
      const visible = filterVisualizerTilesForUser(
        Array.isArray(items) ? items : [],
        authUser,
      );
      const normalized = visible.map((tile) => {
        const rawId = tile._id || tile.id || tile.url || tile.name;
        return {
          _id: rawId,
          id: rawId,
          name: tile.name,
          image: tile.url,
          sizeLabel:
            tile.size?.label ||
            `${tile.size?.width || 600} x ${tile.size?.height || 600} ${(
              tile.size?.unit || "mm"
            ).toUpperCase()}`,
          dimensions: {
            width: tile.size?.width || 600,
            height: tile.size?.height || 600,
          },
          category: tile.category || "general",
          finish: tile.finish || "all",
          color: tile.color || "all",
          surfaceType: tile.surfaceType || "floor",
          canDelete: tile.canDelete ?? false,
          // Keep backend fields so we can debug/inspect + future filtering.
          key: tile.key || null,
          ownerUserId: tile.ownerUserId ?? null,
          visibilityMode: tile.visibilityMode ?? tile.visibility_mode ?? null,
          assignedUserIds:
            tile.assignedUserIds ?? tile.assigned_user_ids ?? null,
        };
      });
      setTileLibrary(normalized.length ? normalized : FALLBACK_TILES);
    } catch {
      setTileLibrary(FALLBACK_TILES);
    } finally {
      setTileLoading(false);
    }
  }, [authUser]);

  const canUploadTiles =
    isSuperAdmin ||
    (authUser?.role === "admin" && roleFeatures?.admin?.canUploadTiles) ||
    ((authUser?.role === "user" || authUser?.role === "executive") && (roleFeatures?.executive?.canUploadTiles ?? roleFeatures?.user?.canUploadTiles));
  const canDeleteOwnTiles =
    isSuperAdmin ||
    (authUser?.role === "admin" && roleFeatures?.admin?.canDeleteOwnTiles) ||
    ((authUser?.role === "user" || authUser?.role === "executive") && (roleFeatures?.executive?.canDeleteOwnTiles ?? roleFeatures?.user?.canDeleteOwnTiles));

  const handleUploadTile = useCallback(async () => {
    if (isGuest) {
      toastError(null, "Please login to upload tiles");
      return;
    }
    if (!canUploadTiles) {
      toastError(null, "Your role does not have upload permission");
      return;
    }
    if (!uploadTileFile) {
      toastError(null, "Select a tile image");
      return;
    }
    if (isCustomSize(uploadTileSizeKey)) {
      const w = Number(uploadTileCustomWidth);
      const h = Number(uploadTileCustomHeight);
      if (!(Number.isFinite(w) && w > 0) || !(Number.isFinite(h) && h > 0)) {
        toastError(
          null,
          "Enter a valid custom tile size in mm (width and height)",
        );
        return;
      }
    }
    setUploadingTile(true);
    try {
      // If user does not select size, default to 300×450 mm.
      const sizeKey =
        uploadTileSizeKey && String(uploadTileSizeKey).trim()
          ? uploadTileSizeKey
          : CUSTOM_SIZE_VALUE;
      const cw =
        uploadTileCustomWidth == null || uploadTileCustomWidth === ""
          ? 300
          : uploadTileCustomWidth;
      const ch =
        uploadTileCustomHeight == null || uploadTileCustomHeight === ""
          ? 450
          : uploadTileCustomHeight;
      const { width, height } = getSizeByLabel(sizeKey, cw, ch);
      const formData = new FormData();
      formData.append("tile", uploadTileFile);
      formData.append(
        "name",
        uploadTileName || uploadTileFile.name.replace(/\.[^.]+$/, ""),
      );
      formData.append("surfaceType", uploadTileSurfaceType);
      formData.append("category", "user");
      formData.append("width", String(width));
      formData.append("height", String(height));
      formData.append("unit", "mm");
      // Default tile size for user uploads (configurable via dropdown)
      await uploadVisualizerTile(formData);
      toastSuccess("Tile uploaded");
      setUploadTileFile(null);
      setUploadTileName("");
      setUploadTileSizeKey("300 × 450 mm");
      setUploadTileCustomWidth(300);
      setUploadTileCustomHeight(450);
      if (uploadTileFileInputRef.current)
        uploadTileFileInputRef.current.value = "";
      await refreshTiles();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403) {
        // Suppress noisy 'Admin access required' from backend; UI already guards upload by role.
        toastError(
          null,
          "You do not have permission to upload tiles with this login.",
        );
      } else {
        toastError(err, "Failed to upload tile");
      }
    } finally {
      setUploadingTile(false);
    }
  }, [
    canUploadTiles,
    isGuest,
    refreshTiles,
    uploadTileFile,
    uploadTileName,
    uploadTileSurfaceType,
  ]);

  const handleDeleteTile = useCallback(
    async (tile) => {
      if (isGuest) return;
      if (!tile?.id) return;
      if (!canDeleteOwnTiles || !tile.canDelete) {
        toastError(null, "You do not have permission to delete this tile");
        return;
      }
      const ok = await confirmToast({
        title: "Delete tile?",
        description: "This tile will be removed from your library.",
      });
      if (!ok) return;
      try {
        await deleteVisualizerTile(tile.id);
        toastSuccess("Tile deleted");
        await refreshTiles();
      } catch (err) {
        toastError(err, "Failed to delete tile");
      }
    },
    [canDeleteOwnTiles, isGuest, refreshTiles],
  );

  useEffect(() => {
    refreshCategories();
    refreshTiles();
  }, [refreshCategories, refreshTiles]);

  useEffect(() => {
    getAppSettings()
      .then((data) => {
        setTilePickerMode(data.tilePickerMode);
        if (data.roleFeatures) {
          setRoleFeatures({
            admin: {
              canUploadTiles: data.roleFeatures.admin?.canUploadTiles !== false,
              canDeleteOwnTiles:
                data.roleFeatures.admin?.canDeleteOwnTiles !== false,
            },
            user: {
              canUploadTiles: data.roleFeatures.user?.canUploadTiles !== false,
              canDeleteOwnTiles:
                data.roleFeatures.user?.canDeleteOwnTiles !== false,
            },
          });
        }
      })
      .catch(() => { });
  }, []);

  // Whenever the user changes room (or room category), reset all per-room
  // design state so the new room starts clean and the tile list is shown
  // according to the current tilePickerMode and default filters.
  useEffect(() => {
    setSelectedDesigns([]);
    setSelectedSurfaceIds([]);
    setActiveSurfaceId(null);
    setSurfaceDesignState({});
    setTileSettings(INITIAL_SETTINGS);
    setTileFilter({ size: "all", search: "", finish: "all" });
    engineRef.current?.selectSurface?.(null);
  }, [selectedRoom, activeCategory]);

  useEffect(() => {
    refreshRoomsByCategory(activeCategory);
  }, [activeCategory, refreshRoomsByCategory]);

  useEffect(() => {
    const measure = () => {
      const canvasEl = engineRef.current?.getCanvasElement?.();
      const container = canvasContainerRef.current;
      if (!canvasEl || !container) return;
      const cRect = canvasEl.getBoundingClientRect();
      const pRect = container.getBoundingClientRect();
      setCanvasRect({ width: cRect.width, height: cRect.height });
      setCanvasOffset({
        left: cRect.left - pRect.left,
        top: cRect.top - pRect.top,
      });
      const imgSize = engineRef.current?.getImageSize?.();
      if (imgSize?.width) setImageSize(imgSize);
    };
    measure();
    const id = setInterval(measure, 400);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", measure);
    };
  }, [roomImageUrl, surfaces]);

  const handleSelectRoom = useCallback((room) => {
    setSelectedRoom(room);
    setRoomImageUrl(room.url);
    setRoomConfig(room.roomConfig || null);
    setPsdBuffer(null);
    setSurfaces([]);
    setSelectedSurfaceIds([]);
    setActiveSurfaceId(null);
    setHoveredSurfaceId(null);
    setSelectedTile(null);
    setSelectedDesigns([]);
    setControlPanelOpen(false);
    engineRef.current?.hoverSurface(null);
  }, []);

  const handleUploadRoom = async (e) => {
    if (!isSuperAdmin) {
      toastError(null, "Only Super Admin can upload rooms");
      return;
    }
    const file = e.target?.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (isPsdFile(file)) {
        const result = await extractPsdLayersFromFile(file);
        if (result?.compositeDataUrl) {
          const name = file.name.replace(/\.psd$/i, "") || "Room";
          const item = {
            id: `psd-${Date.now()}`,
            filename: name,
            key: name,
            category: activeCategory,
            url: result.compositeDataUrl,
            isUploadedPsd: true,
          };
          setRoomImages((prev) => [item, ...prev]);
          setSelectedRoom(item);
          setRoomImageUrl(item.url);
          setRoomConfig(null);
          setPsdBuffer(await file.arrayBuffer());
        }
      } else {
        const formData = new FormData();
        formData.append("room", file);
        formData.append("category", activeCategory);
        const data = await uploadRoomImage(formData);
        const item = {
          id: data.id || null,
          filename: data.filename,
          key: data.key || data.filename,
          category: data.category || activeCategory,
          url: data.url || getRoomImageUrl(data.filename),
        };
        setRoomImages((prev) => [item, ...prev]);
        setSelectedRoom(item);
        setRoomImageUrl(item.url);
        setRoomConfig(null);
        setPsdBuffer(null);
      }
      setSelectedSurfaceIds([]);
      setActiveSurfaceId(null);
      setSelectedTile(null);
      setSelectedDesigns([]);
      toastSuccess("Room uploaded");
    } catch (err) {
      console.warn("Room upload failed:", err);
      toastError(err, "Failed to upload room");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteRoom = useCallback(
    async (room, e) => {
      e?.stopPropagation?.();
      if (!isSuperAdmin) return;
      if (room.source === "local") return;
      const ok = await confirmToast({
        title: "Delete room?",
        description: "This room will be removed from your uploaded list.",
      });
      if (!ok) return;
      const id = room.id;
      const key = room.key || room.filename;
      setDeletingRoomId(room.filename);
      try {
        if (room.isUploadedPsd) {
          setRoomImages((prev) =>
            prev.filter((r) => r.filename !== room.filename),
          );
        } else if (id) {
          await deleteRoomImageById(id);
          setRoomImages((prev) => prev.filter((r) => r.id !== id));
        } else {
          await deleteRoomImage(key);
          setRoomImages((prev) => prev.filter((r) => r.key !== key));
        }
        if (selectedRoom?.filename === room.filename) {
          setRoomImageUrl(null);
          setSelectedRoom(null);
        }
        toastSuccess("Room deleted");
      } catch {
        toastError(null, "Failed to delete room");
      } finally {
        setDeletingRoomId(null);
      }
    },
    [isSuperAdmin, selectedRoom?.filename],
  );

  const applyTileToEngine = useCallback(
    async (designs, settings, surfaceId) => {
      const requestId = ++patternRequestIdRef.current;
      const surface = surfaces.find((s) => s.id === surfaceId);
      const isWall = surface && surface.type !== "floor";
      const rowLayout =
        settings.layout === "row" || settings.layout === "stack";
      const wallPlacedRows =
        (activeCategory === "bathroom" || activeCategory === "kitchen") &&
        isWall;
      let wallMaxTileCourses = 0;
      if (
        isWall &&
        (activeCategory === "bathroom" || activeCategory === "kitchen") &&
        rowLayout &&
        !wallPlacedRows
      ) {
        const w = settings.wallMaxTileCourses;
        if (w == null || w === "" || Number(w) === 0) wallMaxTileCourses = 0;
        else
          wallMaxTileCourses = Math.max(1, Math.min(80, Math.round(Number(w))));
      }
      const patternSettings = { ...settings, wallMaxTileCourses };
      let res;
      if (wallPlacedRows) {
        res = await generateBathroomPlacedRowsPattern(designs || [], settings);
      } else {
        res = await generateTilePattern(designs || [], patternSettings);
      }
      if (requestId !== patternRequestIdRef.current) return;
      if (wallPlacedRows && !res?.canvas && engineRef.current) {
        engineRef.current.clearSurfaceTiles(surfaceId);
        return;
      }
      if (res?.canvas && engineRef.current) {
        const primary = designs?.[0];
        const rowC =
          settings.rowCount != null && settings.rowCount >= 1
            ? settings.rowCount
            : undefined;
        const colC =
          settings.columnCount != null && settings.columnCount >= 1
            ? settings.columnCount
            : undefined;
        const designKey = (designs || [])
          .map((d) => d?._id || d?.id || d?.key || d?.image || d?.name)
          .join("-");
        const cacheKey = wallPlacedRows
          ? `placed-rows-${activeCategory}-${designKey}-${settings.groutSize}-${settings.groutColor
          }-${settings.rotationDeg || 0}-${settings.wallSkipBottomCourses ?? "d"
          }-${surfaceId}`
          : `${designKey}-${settings.layout}-${settings.groutSize}-${settings.groutColor
          }-${settings.rotationDeg || 0}-${settings.solidColor || "none"}-${rowC ?? "auto"
          }-${colC ?? "auto"}-${settings.progressiveRows ? "prog" : "full"}-${Number(settings.totalRows) || 0
          }-${wallMaxTileCourses}-${res.patternPhysicalHeightMm || 0}-${res.patternBandCount || 0
          }-${JSON.stringify(settings.tileSpans || {})}-horiz-${surfaceId}`;
        const parsedSizePrimary = primary ? parseTileSizeMm(primary) : null;
        const wallExtentsPrimary = primary
          ? normalizeWallTileExtentsMm(primary)
          : null;
        const tileSizeMm = parsedSizePrimary
          ? { width: parsedSizePrimary.width, height: parsedSizePrimary.height }
          : wallExtentsPrimary
            ? {
              width: wallExtentsPrimary.widthMm,
              height: wallExtentsPrimary.heightMm,
            }
            : { width: 600, height: 600 };
        engineRef.current.applyTile(res.canvas, surfaceId, cacheKey, {
          tileSizeMm,
          category: activeCategory,
          // Important: placed-row generator already outputs a full wall-height stack with
          // cleared top region; using 'row' prevents vertical repeating in texture mapping.
          layout: wallPlacedRows ? "row" : settings.layout,
          rotationDeg: settings.rotationDeg || 0,
          rowCount: wallPlacedRows ? 1 : rowC,
          columnCount: wallPlacedRows ? 1 : colC,
          patternPhysicalHeightMm: res.patternPhysicalHeightMm || 0,
          patternBandCount: wallPlacedRows ? 0 : res.patternBandCount || 0,
          wallMaxTileCourses: wallPlacedRows ? 0 : wallMaxTileCourses,
          groutSize: settings.groutSize,
          groutColor: settings.groutColor,
        });
      }
    },
    [surfaces, activeCategory],
  );

  const handleSurfacesReady = useCallback((detectedSurfaces) => {
    const normalized = (detectedSurfaces || []).map(normalizeSurface);

    console.log("Normalized Surfaces:", normalized);

    setSurfaces(normalized);
    setSurfaceDesignState({});
    setSelectedSurfaceIds([]);
    setActiveSurfaceId(null);
    engineRef.current?.selectSurface(null);
  }, []);

  // If user clicks a tile before surfaces are detected, apply it once surfaces arrive.
  useEffect(() => {
    if (!surfaces.length) return;
    const pending = pendingFirstApplyRef.current;
    if (!pending?.designs?.length) return;
    // Engine might not be ready yet on first paint; wait until ref is attached.
    if (!engineRef.current) return;

    const targetSurfaceId =
      pending.surfaceId || activeSurfaceId || surfaces[0].id;
    if (!targetSurfaceId) return;
    if (!activeSurfaceId) {
      setSelectedSurfaceIds([targetSurfaceId]);
      setActiveSurfaceId(targetSurfaceId);
      engineRef.current?.selectSurface(targetSurfaceId);
    }
    setControlPanelOpen(true);
    setRoomSelectorCollapsed(true);
    pendingFirstApplyRef.current = null;
  }, [surfaces, activeSurfaceId]);

  const hasAppliedTiles = useMemo(() => {
    return Object.keys(surfaceDesignState || {}).some(
      (key) => surfaceDesignState[key]?.designs?.length > 0 || surfaceDesignState[key]?.selectedDesigns?.length > 0
    ) || selectedDesigns.length > 0;
  }, [surfaceDesignState, selectedDesigns]);

  const handleIndicatorClick = useCallback(
    (surfaceId) => {
      if (!surfaceId) return;
      setRoomSelectorCollapsed(true);
      setControlPanelOpen(true);
      const saved = surfaceDesignState[surfaceId];
      const savedDesigns = saved?.designs || [];
      const savedSettings = saved?.settings || INITIAL_SETTINGS;
      setActiveSurfaceId(surfaceId);
      setSelectedDesigns(savedDesigns);
      setSelectedTile(savedDesigns[0] || null);
      setTileSettings(savedSettings);
      engineRef.current?.selectSurface(surfaceId);
      setSelectedSurfaceIds([surfaceId]);
    },
    [surfaceDesignState],
  );

  const handleIndicatorHover = useCallback((surfaceId) => {
    setHoveredSurfaceId(surfaceId);
    engineRef.current?.hoverSurface(surfaceId);
  }, []);

  const handleSelectTile = useCallback(
    (tile) => {
      if (!tile) return;
      const isBathroom = activeCategory === "bathroom";
      const isKitchen = activeCategory === "kitchen";
      const isBandRoom = isBathroom || isKitchen;
      const isFloorSurface = selectedSurfaceType === "floor";
      const allowMultiBathroomWall = isBathroom && !isFloorSurface;
      const allowMultiKitchenWall = isKitchen && !isFloorSurface;

      // Compute next settings synchronously so first click applies (avoid stale state reads).
      const patch =
        allowMultiBathroomWall || allowMultiKitchenWall
          ? {
            // Wall (bathroom/kitchen): placed-rows pipeline (one click = one row).
            layout: "straight",
            progressiveRows: false,
            totalRows: 0,
            rowCount: 1,
            columnCount: 1,
            wallMaxTileCourses: 0,
            wallSkipBottomCourses: tileSettings.wallSkipBottomCourses ?? 0,
            solidColor: null,
          }
          : isBandRoom && isFloorSurface
            ? {
              layout: "straight",
              progressiveRows: false,
              totalRows: 0,
              rowCount: 0,
              columnCount: 0,
              singlePatternMode: true,
              solidColor: null,
            }
            : { solidColor: null };
      const nextTileSettings = { ...tileSettings, ...patch };
      setTileSettings(nextTileSettings);

      const baseDesign = {
        ...tile,
        layerId: `${Date.now()}-${Math.random()}`,
      };
      let next;
      if (allowMultiBathroomWall || allowMultiKitchenWall) {
        const placementSettings = {
          ...nextTileSettings,
          wallSkipBottomCourses: nextTileSettings.wallSkipBottomCourses ?? 0,
        };
        if (!canPlaceNextBathroomWallRow(selectedDesigns, tile, placementSettings)) {
          toastError(null, "Maximum rows reached");
          return;
        }
        if (selectedDesigns.length >= MAX_SELECTED_DESIGNS) {
          next = selectedDesigns;
        } else {
          next = [...selectedDesigns, baseDesign];
        }
      } else {
        next = [baseDesign];
      }

      const primary = next[0] || null;
      setSelectedTile(primary);
      setSelectedDesigns(next);

      let targetSurfaceId = activeSurfaceId;
      if (!targetSurfaceId && surfaces.length && next.length) {
        targetSurfaceId = surfaces[0].id;
        setSelectedSurfaceIds([targetSurfaceId]);
        setActiveSurfaceId(targetSurfaceId);
        engineRef.current?.selectSurface(targetSurfaceId);
        setControlPanelOpen(true);
        setRoomSelectorCollapsed(true);
      }

      const appliedSettings = { ...nextTileSettings };

      if (!targetSurfaceId && next.length) {
        // Surfaces not ready yet — queue apply so the first click still works.
        pendingFirstApplyRef.current = {
          designs: next,
          settings: appliedSettings,
        };
        return;
      }

      if (targetSurfaceId && next.length) {
        // Engine ref may attach a moment later on first load; queue so first click still applies.
        if (!engineRef.current) {
          pendingFirstApplyRef.current = {
            designs: next,
            settings: appliedSettings,
            surfaceId: targetSurfaceId,
          };
          return;
        }
      }
    },
    [
      activeSurfaceId,
      surfaces,
      activeCategory,
      selectedSurfaceType,
      applyTileToEngine,
      tileSettings,
      selectedDesigns,
    ],
  );

  const handleApplyDesign = useCallback(
    (designs, settings) => {
      const isBathroom = activeCategory === "bathroom";
      const isBandRoom = isBathroom || activeCategory === "kitchen";
      const isFloorSurface = selectedSurfaceType === "floor";
      let nextDesigns = designs || [];
      let nextSettings = settings;
      if (isBandRoom && isFloorSurface) {
        nextDesigns = nextDesigns.length ? [nextDesigns[0]] : [];
        nextSettings = {
          ...settings,
          layout: "straight",
          progressiveRows: false,
          totalRows: 0,
          rowCount: 0,
          columnCount: 0,
          singlePatternMode: true,
          solidColor: settings?.solidColor ?? null,
        };
      } else if (isBathroom && !isFloorSurface && nextDesigns.length) {
        nextSettings = {
          ...settings,
          layout: "straight",
          progressiveRows: false,
          totalRows: 0,
          rowCount: 1,
          columnCount: 1,
          wallMaxTileCourses: 0,
          wallSkipBottomCourses: settings?.wallSkipBottomCourses ?? 0,
          solidColor: settings?.solidColor ?? null,
        };
      }
      setTileSettings(nextSettings);
      setSelectedDesigns(nextDesigns);
      setSelectedTile(nextDesigns[0] || null);
      if (!activeSurfaceId || !nextDesigns.length) return;
    },
    [activeSurfaceId, activeCategory, selectedSurfaceType, applyTileToEngine],
  );

  // Automatically re-apply tiles on the surface whenever tileSettings (expandFactor, rotationDeg, grout, layout) or selectedDesigns change
  useEffect(() => {
    if (!activeSurfaceId || !selectedDesigns.length || !engineRef.current) return;
    applyTileToEngine(selectedDesigns, tileSettings, activeSurfaceId);
  }, [tileSettings, selectedDesigns, activeSurfaceId, applyTileToEngine]);

  const handleSwapDesign = useCallback(
    (index, direction) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= selectedDesigns.length) return;
      const next = [...selectedDesigns];
      const tmp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = tmp;
      setSelectedTile(next[0] || null);
      setSelectedDesigns(next);
    },
    [activeSurfaceId, applyTileToEngine, tileSettings, selectedDesigns],
  );

  const handleUpdateTileSpan = useCallback(
    (designKey, key, value) => {
      const next = {
        ...tileSettings,
        tileSpans: {
          ...(tileSettings.tileSpans || {}),
          [designKey]: {
            ...(tileSettings.tileSpans?.[designKey] || {}),
            [key]: value,
          },
        },
      };
      setTileSettings(next);
    },
    [activeSurfaceId, selectedDesigns, applyTileToEngine, tileSettings],
  );

  const handleRemoveDesign = useCallback(
    (index) => {
      const next = selectedDesigns.filter((_, i) => i !== index);
      setSelectedTile(next[0] || null);
      setSelectedDesigns(next);
    },
    [activeSurfaceId, applyTileToEngine, tileSettings, selectedDesigns],
  );

  const handleToggleReflection = useCallback(() => {
    setReflectionEnabled((prev) => {
      const next = !prev;
      engineRef.current?.toggleReflection(next);
      return next;
    });
  }, []);

  const handleSaveToCloud = async () => {
    const dataURL = engineRef.current?.getDataURL?.("image/png");
    if (!dataURL) return;
    setSavingExport(true);
    setExportUrl(null);
    try {
      const { url } = await exportRoomDesign({ image: dataURL });
      setExportUrl(url);
    } finally {
      setSavingExport(false);
    }
  };

  const handleDownloadPNG = useCallback(async () => {
    if (downloading4K) return;
    setDownloading4K(true);
    try {
      const res = await engineRef.current?.downloadHD({
        resolution: "4k",
        format: "image/png",
        roomName: selectedRoom?.filename || selectedRoom?.name || "Room",
        watermark: {
          enabled: true,
          brand: " POWERED BY TILEVERZ ",
        },
      });
      toastSuccess(`Downloaded 4K Image (${res?.width || 3840} × ${res?.height || 2160} px)`);
    } catch (err) {
      console.warn("Download failed:", err);
      toastError(err.message || "Download failed");
    } finally {
      setDownloading4K(false);
    }
  }, [downloading4K, selectedRoom]);

  const handleReset = useCallback(() => {
    setSelectedTile(null);
    setSelectedDesigns([]);
    setSelectedSurfaceIds([]);
    setActiveSurfaceId(null);
    setSurfaceDesignState({});
    setControlPanelOpen(false);
    setReflectionEnabled(false);
    setExportUrl(null);
    setTileSettings(INITIAL_SETTINGS);
    engineRef.current?.reset();
  }, []);

  const handleToggleCompareMode = useCallback(() => {
    if (isCompareMode) {
      setIsCompareMode(false);
      setCompareDesignDataUrl(null);
      setCompareDividerPercent(50);
      return;
    }
    const dataUrl = engineRef.current?.getDataURL?.("image/png");
    if (dataUrl) {
      setCompareDesignDataUrl(dataUrl);
      setIsCompareMode(true);
      setCompareDividerPercent(50);
    }
  }, [isCompareMode]);

  useEffect(() => {
    if (!isCompareMode) return;
    const container = compareContainerRef.current;
    const onMove = (e) => {
      if (!isDraggingCompareRef.current || !container) return;
      if (e.cancelable) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();

      const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
      lastComparePctRef.current = pct;

      // ⚡ DIRECT GPU DOM UPDATE FOR 120FPS ZERO-LAG DRAGGING
      if (compareOverlayImgRef.current) {
        compareOverlayImgRef.current.style.clipPath = `inset(0 0 0 ${pct}%)`;
        compareOverlayImgRef.current.style.webkitClipPath = `inset(0 0 0 ${pct}%)`;
      }
      if (desktopCompareOverlayImgRef.current) {
        desktopCompareOverlayImgRef.current.style.clipPath = `inset(0 0 0 ${pct}%)`;
        desktopCompareOverlayImgRef.current.style.webkitClipPath = `inset(0 0 0 ${pct}%)`;
      }
      if (compareHandleRef.current) {
        compareHandleRef.current.style.left = `${pct}%`;
      }
      if (desktopCompareHandleRef.current) {
        desktopCompareHandleRef.current.style.left = `${pct}%`;
      }
    };

    const onUp = () => {
      if (isDraggingCompareRef.current) {
        isDraggingCompareRef.current = false;
        setCompareDividerPercent(lastComparePctRef.current);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: false });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    window.addEventListener("touchcancel", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
      window.removeEventListener("touchcancel", onUp);
    };
  }, [isCompareMode]);

  // In compare mode, refresh the "with tiles" snapshot when user changes tiles (Wall/Floor selection or design)
  useEffect(() => {
    if (!isCompareMode) return;
    const t = setTimeout(() => {
      const dataUrl = engineRef.current?.getDataURL?.("image/png");
      if (dataUrl) setCompareDesignDataUrl(dataUrl);
    }, 150);
    return () => clearTimeout(t);
  }, [isCompareMode, selectedDesigns, tileSettings, activeSurfaceId]);

  useEffect(() => {
    if (!activeSurfaceId) return;

    const applied = appliedStateRef.current[activeSurfaceId];
    const isAlreadyApplied = applied &&
      designsEqual(applied.designs, selectedDesigns) &&
      settingsEqual(applied.settings, tileSettings);

    if (!selectedDesigns.length && !tileSettings.solidColor) {
      if (!applied || applied.designs.length || applied.settings.solidColor) {
        appliedStateRef.current[activeSurfaceId] = { designs: [], settings: tileSettings };
        engineRef.current?.clearSurfaceTiles?.(activeSurfaceId);
        setSurfaceDesignState((prevState) => ({
          ...prevState,
          [activeSurfaceId]: { designs: [], settings: tileSettings },
        }));
      }
      return;
    }

    if (isAlreadyApplied) {
      return;
    }

    appliedStateRef.current[activeSurfaceId] = { designs: selectedDesigns, settings: tileSettings };
    applyTileToEngine(selectedDesigns, tileSettings, activeSurfaceId);
    setSurfaceDesignState((prevState) => ({
      ...prevState,
      [activeSurfaceId]: { designs: selectedDesigns, settings: tileSettings },
    }));
  }, [tileSettings, selectedDesigns, activeSurfaceId, applyTileToEngine]);

  const handleUndoLastBathroomRow = useCallback(() => {
    if (activeCategory !== "bathroom" || selectedSurfaceType === "floor")
      return;
    setSelectedDesigns((prev) => {
      if (!prev.length) return prev;
      const next = prev.slice(0, -1);
      setSelectedTile(next[0] || null);
      return next;
    });
  }, [activeCategory, selectedSurfaceType]);

  const activeSurfaceLabel = useMemo(() => {
    const active = surfaces.find((s) => s.id === activeSurfaceId);
    return active?.label || null;
  }, [surfaces, activeSurfaceId]);

  const surfaceSummary = useMemo(() => {
    const wall = surfaces.find((s) => s.type === "wall");
    const floor = surfaces.find((s) => s.type === "floor");
    return { wall, floor };
  }, [surfaces]);

  const tileSizeOptions = useMemo(() => {
    const source = tileLibrary.length ? tileLibrary : FALLBACK_TILES;
    return Array.from(new Set(source.map((t) => t.sizeLabel)));
  }, [tileLibrary]);

  const filteredTiles = useMemo(() => {
    const source = tileLibrary.length ? tileLibrary : FALLBACK_TILES;
    return source.filter((tile) => {
      const bySurface = selectedSurfaceType
        ? tile.surfaceType === selectedSurfaceType ||
        tile.surfaceType === "both"
        : true;
      const bySize =
        tileFilter.size === "all" ? true : tile.sizeLabel === tileFilter.size;
      const byFinish =
        tileFilter.finish === "all"
          ? true
          : (tile.finish || "").toLowerCase() ===
          tileFilter.finish.toLowerCase();
      const bySearch = tileFilter.search.trim()
        ? tile.name
          .toLowerCase()
          .includes(tileFilter.search.trim().toLowerCase())
        : true;
      return bySurface && bySize && byFinish && bySearch;
    });
  }, [tileLibrary, selectedSurfaceType, tileFilter]);

  if (isSmallScreen) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          maxHeight: "100%",
          minHeight: 0,
          background: isDark ? "#090d16" : "#e5e7eb",
          overflow: "hidden",
          position: "relative",
          boxSizing: "border-box",
        }}
      >
        {/* 1. TOP ROOM CANVAS AREA */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0f172a",
            overflow: "hidden",
          }}
        >
          {roomImageUrl ? (
            <div
              ref={canvasContainerRef}
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  visibility: isCompareMode ? "hidden" : "visible",
                }}
              >
                <RoomCanvasEngine
                  ref={engineRef}
                  key={`${roomImageUrl}-${roomConfig ? "cfg" : "plain"}-${psdBuffer ? "psd" : "nopsd"}`}
                  roomImageUrl={roomImageUrl}
                  roomConfig={roomConfig}
                  psdBuffer={psdBuffer}
                  surfaceOverlayEnabled
                  onSurfacesReady={handleSurfacesReady}
                  onError={(err) => console.warn("Engine error:", err)}
                />

                {/* Surface indicators overlaid on canvas */}
                {!isCompareMode && !!surfaces.length && (
                  <SurfaceIndicator
                    surfaces={surfaces}
                    selectedId={activeSurfaceId}
                    hoveredId={hoveredSurfaceId}
                    imageSize={imageSize}
                    canvasRect={canvasRect}
                    canvasOffset={canvasOffset}
                    onHover={handleIndicatorHover}
                    onClick={handleIndicatorClick}
                  />
                )}
              </div>

              {/* Compare Split View if compare active */}
              {isCompareMode && compareDesignDataUrl && (
                <div
                  ref={compareContainerRef}
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 10,
                    background: "rgba(30, 41, 59, 0.85)",
                    overflow: "hidden",
                    touchAction: "none",
                    userSelect: "none",
                    WebkitUserSelect: "none",
                  }}
                >
                  <img
                    src={roomImageUrl}
                    alt="Original"
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      pointerEvents: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                    }}
                  />
                  <img
                    ref={compareOverlayImgRef}
                    src={compareDesignDataUrl}
                    alt="With tiles"
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      pointerEvents: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                      willChange: "clip-path",
                      clipPath: `inset(0 0 0 ${compareDividerPercent}%)`,
                      WebkitClipPath: `inset(0 0 0 ${compareDividerPercent}%)`,
                    }}
                  />
                  <div
                    ref={compareHandleRef}
                    role="slider"
                    aria-valuenow={compareDividerPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    tabIndex={0}
                    onMouseDown={(e) => {
                      isDraggingCompareRef.current = true;
                      if (e.cancelable) e.preventDefault();
                      e.stopPropagation();
                    }}
                    onTouchStart={(e) => {
                      isDraggingCompareRef.current = true;
                      if (e.cancelable) e.preventDefault();
                      e.stopPropagation();
                    }}
                    style={{
                      position: "absolute",
                      left: `${compareDividerPercent}%`,
                      top: 0,
                      bottom: 0,
                      width: "12px",
                      marginLeft: "-6px",
                      background: "rgba(15, 23, 42, 0.9)",
                      cursor: "col-resize",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 20,
                      touchAction: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                    }}
                  >
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        background: "rgba(15, 23, 42, 0.95)",
                        border: "2px solid #fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
                      }}
                    >
                      <ChevronLeft size={14} color="#fff" />
                      <ChevronRight size={14} color="#fff" />
                    </div>
                  </div>
                </div>
              )}

              {/* Back Button for mobile / tablet view */}
              <button
                type="button"
                onClick={handleBackToChangeRoomOrDashboard}
                style={{
                  position: "absolute",
                  top: "10px",
                  left: "10px",
                  zIndex: 15,
                  padding: "6px 12px",
                  borderRadius: "16px",
                  background: "rgba(15, 23, 42, 0.8)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "#fff",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                }}
              >
                <ChevronLeft size={16} color="#fff" />
                <span>
                  {activeSurfaceId || selectedDesigns.length > 0
                    ? "Change Room"
                    : "Dashboard"}
                </span>
              </button>

              {/* Active editing label top overlay */}
              <div
                style={{
                  position: "absolute",
                  top: "10px",
                  left: "clamp(130px, 36vw, 155px)",
                  zIndex: 4,
                  padding: "6px 12px",
                  borderRadius: "16px",
                  background: "rgba(15, 23, 42, 0.55)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#fff",
                  pointerEvents: "none",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "calc(100% - 210px)",
                }}
              >
                {activeSurfaceLabel
                  ? `Editing ${activeSurfaceLabel}`
                  : "Select Wall or Floor"}
              </div>

              {/* Download PNG Icon Top Right */}
              <button
                type="button"
                onClick={handleDownloadPNG}
                disabled={downloading4K}
                title="Download PNG (4K)"
                style={{
                  position: "absolute",
                  top: "10px",
                  right: "10px",
                  zIndex: 5,
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "rgba(15, 23, 42, 0.65)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: downloading4K ? "wait" : "pointer",
                  opacity: downloading4K ? 0.7 : 1,
                }}
              >
                <Download size={15} />
              </button>
            </div>
          ) : (
            <div style={{ color: "#94a3b8", textAlign: "center" }}>
              <ImagePlus size={40} style={{ opacity: 0.4 }} />
              <p style={{ fontSize: "14px", fontWeight: 700, marginTop: "8px" }}>
                Select a room to begin
              </p>
            </div>
          )}
        </div>

        {/* Powered by watermark badge */}
        <div style={{ background: "#e5e7eb", padding: "2px 10px", textAlign: "right" }}>
          <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 600 }}>
            Powered By <strong style={{ color: "#000F45" }}>Tileverz</strong>
          </span>
        </div>

        {/* 2. MIDDLE HORIZONTAL CONTROL TOOLBAR (Pill buttons) */}
        <div
          style={{
            flexShrink: 0,
            padding: "8px 10px",
            background: "#e5e7eb",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            overflowX: "auto",
            WebkitOverflowScrolling: "touch",
            scrollbarWidth: "none",
          }}
        >
          {/* Surface Toggles: Wall / Floor */}
          {surfaceSummary.wall && (
            <button
              type="button"
              onClick={() => handleIndicatorClick(surfaceSummary.wall.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                borderRadius: "8px",
                border: activeSurfaceId === surfaceSummary.wall.id ? "2px solid #000F45" : "1px solid #d1d5db",
                background: activeSurfaceId === surfaceSummary.wall.id ? "#eef2ff" : "#ffffff",
                color: activeSurfaceId === surfaceSummary.wall.id ? "#000F45" : "#374151",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              }}
            >
              Wall
            </button>
          )}

          {surfaceSummary.floor && (
            <button
              type="button"
              onClick={() => handleIndicatorClick(surfaceSummary.floor.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                borderRadius: "8px",
                border: activeSurfaceId === surfaceSummary.floor.id ? "2px solid #000F45" : "1px solid #d1d5db",
                background: activeSurfaceId === surfaceSummary.floor.id ? "#eef2ff" : "#ffffff",
                color: activeSurfaceId === surfaceSummary.floor.id ? "#000F45" : "#374151",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              }}
            >
              Floor
            </button>
          )}

          {/* Change Room Option */}
          <button
            type="button"
            onClick={() => setMobileModal("rooms")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: mobileModal === "rooms" ? "#eef2ff" : "#ffffff",
              color: mobileModal === "rooms" ? "#000F45" : "#1e293b",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <ImagePlus size={13} /> Change Room
          </button>

          {/* Upload Tile Option for Mobile/Tablet */}
          {canUploadTiles && (
            <button
              type="button"
              onClick={() => setUploadPopupOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                borderRadius: "8px",
                border: "1px solid #000F45",
                background: uploadPopupOpen ? "#000F45" : "#eef2ff",
                color: uploadPopupOpen ? "#ffffff" : "#000F45",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              }}
            >
              <Upload size={13} /> Upload
            </button>
          )}

          {/* Filter Option */}
          <button
            type="button"
            onClick={() => setMobileModal("filter")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: mobileModal === "filter" ? "#eef2ff" : "#ffffff",
              color: mobileModal === "filter" ? "#000F45" : "#1e293b",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <Filter size={13} /> Filter
          </button>

          {/* Grout Option */}
          <button
            type="button"
            onClick={() => setMobileModal("grout")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: mobileModal === "grout" ? "#eef2ff" : "#ffffff",
              color: mobileModal === "grout" ? "#000F45" : "#1e293b",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <Grid size={13} /> Grout
          </button>

          {/* Layout Option */}
          <button
            type="button"
            onClick={() => setMobileModal("layout")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: mobileModal === "layout" ? "#eef2ff" : "#ffffff",
              color: mobileModal === "layout" ? "#000F45" : "#1e293b",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <Sliders size={13} /> Layout
          </button>

          {/* Compare Option */}
          <button
            type="button"
            onClick={handleToggleCompareMode}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: isCompareMode ? "none" : "1px solid #d1d5db",
              background: isCompareMode ? "#000F45" : "#ffffff",
              color: isCompareMode ? "#ffffff" : "#1e293b",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <Layers size={13} /> Compare
          </button>

          {/* Reset Icon */}
          <button
            type="button"
            onClick={handleReset}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              background: "#ffffff",
              color: "#64748b",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
            title="Reset"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        {/* 3. BOTTOM TILE CAROUSEL */}
        <div
          style={{
            flexShrink: 0,
            padding: "8px 10px",
            background: "#e5e7eb",
            borderTop: "1px solid #d1d5db",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: "10px",
              overflowX: "auto",
              overflowY: "hidden",
              paddingBottom: "2px",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {/* Upload Tile Card Button for Mobile */}
            {canUploadTiles && (
              <div
                onClick={() => setUploadPopupOpen(true)}
                style={{
                  flexShrink: 0,
                  width: "72px",
                  height: "72px",
                  borderRadius: "10px",
                  border: "2px dashed #000F45",
                  background: "#eef2ff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: "#000F45",
                  gap: "2px",
                }}
              >
                <Upload size={18} />
                <span style={{ fontSize: "10px", fontWeight: 800 }}>Upload</span>
              </div>
            )}
            {filteredTiles.map((tile) => {
              const tileId = tile._id || tile.id;
              const isSelected = selectedDesigns.some(
                (d) => (d._id || d.id) === tileId
              );
              const isFav = favorites.has(tileId);

              return (
                <div
                  key={tileId || tile.name}
                  onClick={() => handleSelectTile(tile)}
                  style={{
                    position: "relative",
                    flexShrink: 0,
                    width: "72px",
                    height: "72px",
                    borderRadius: "10px",
                    border: isSelected
                      ? "3px solid #000F45"
                      : isDark
                        ? "1px solid #334155"
                        : "1px solid #cbd5e1",
                    overflow: "hidden",
                    cursor: "pointer",
                    background: isDark ? "#1e293b" : "#fff",
                    boxShadow: isSelected ? "0 4px 12px rgba(0,0,0,0.2)" : "none",
                    transition: "all 0.15s ease",
                  }}
                >
                  <img
                    src={tile.image}
                    alt={tile.name}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      pointerEvents: "none",
                    }}
                  />

                  {/* Favorite Heart Badge */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(tileId);
                    }}
                    style={{
                      position: "absolute",
                      top: "4px",
                      right: "4px",
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      background: "rgba(0,0,0,0.45)",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <Heart
                      size={11}
                      color={isFav ? "#ef4444" : "#ffffff"}
                      fill={isFav ? "#ef4444" : "none"}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. MOBILE / TABLET BOTTOM SHEET MODAL (Rooms, Grout, Layout) */}
        {mobileModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.5)",
              zIndex: 999,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
            }}
            onClick={() => setMobileModal(null)}
          >
            <div
              style={{
                background: isDark ? "#111827" : "#fff",
                borderTopLeftRadius: "16px",
                borderTopRightRadius: "16px",
                padding: "16px",
                maxHeight: "75vh",
                overflowY: "auto",
                boxShadow: isDark ? "0 -10px 25px rgba(0,0,0,0.5)" : "0 -10px 25px rgba(0,0,0,0.15)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "12px",
                  borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
                  paddingBottom: "8px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {mobileModal === "rooms" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileModal(null);
                        navigate("/dashboard");
                      }}
                      style={{
                        border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                        background: isDark ? "#1e293b" : "#f8fafc",
                        borderRadius: "6px",
                        padding: "4px 8px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "11px",
                        fontWeight: 700,
                        color: isDark ? "#f8fafc" : "#475569",
                      }}
                    >
                      <ChevronLeft size={14} />
                      <span>Dashboard</span>
                    </button>
                  )}
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "15px",
                      fontWeight: 800,
                      color: isDark ? "#f8fafc" : "#0f172a",
                      textTransform: "capitalize",
                    }}
                  >
                    {mobileModal === "rooms" ? "Change Room" : `${mobileModal} Options`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileModal(null)}
                  style={{
                    border: "none",
                    background: isDark ? "#1e293b" : "#f1f5f9",
                    color: isDark ? "#94a3b8" : "#475569",
                    borderRadius: "50%",
                    padding: "4px",
                    cursor: "pointer",
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* ROOMS MODAL */}
              {mobileModal === "rooms" && (
                <div>
                  {/* <button
                    type="button"
                    onClick={() => {
                      setMobileModal(null);
                      navigate("/panorama");
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: "12px",
                      border: "none",
                      background: "linear-gradient(135deg, #0d9488 0%, #0f766e 100%)",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: "12px",
                      marginBottom: "12px",
                      cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(13, 148, 136, 0.25)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span>🌐</span>
                      <span>Explore 3D Panoramic Rooms</span>
                    </div>
                    <span style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "12px", background: "rgba(0,0,0,0.25)" }}>
                      Open 3D →
                    </span>
                  </button> */}
                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#94a3b8" : "#64748b", marginBottom: "6px" }}>
                    Select Category
                  </div>
                  <div style={{ display: "flex", gap: "6px", overflowX: "auto", marginBottom: "12px" }}>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: activeCategory === cat ? (isDark ? "1.5px solid #38bdf8" : "1.5px solid #000F45") : (isDark ? "1px solid #334155" : "1px solid #e2e8f0"),
                          background: activeCategory === cat ? (isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff") : (isDark ? "#1e293b" : "#fff"),
                          color: activeCategory === cat ? (isDark ? "#38bdf8" : "#000F45") : (isDark ? "#e2e8f0" : "#475569"),
                          fontSize: "11px",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                        }}
                      >
                        {labelCategory(cat)}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#94a3b8" : "#64748b", marginBottom: "6px" }}>
                    Select Room Image
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: "8px", maxHeight: "300px", overflowY: "auto" }}>
                    {roomImages.map((room) => {
                      const isSelected = selectedRoom?.filename === room.filename;
                      return (
                        <div
                          key={room.filename}
                          onClick={() => {
                            handleSelectRoom(room);
                            setMobileModal(null);
                          }}
                          style={{
                            border: isSelected ? (isDark ? "2px solid #38bdf8" : "2px solid #000F45") : (isDark ? "1px solid #334155" : "1px solid #e2e8f0"),
                            borderRadius: "8px",
                            overflow: "hidden",
                            background: isSelected
                              ? (isDark ? "rgba(0, 15, 69, 0.15)" : "#eef2ff")
                              : (isDark ? "#1e293b" : "#fff"),
                            cursor: "pointer",
                            padding: "4px",
                          }}
                        >
                          <img
                            src={room.url}
                            alt={room.filename}
                            style={{ width: "100%", height: "70px", objectFit: "cover", borderRadius: "6px" }}
                          />
                          <div style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            marginTop: "4px",
                            textAlign: "center",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            color: isSelected
                              ? (isDark ? "#38bdf8" : "#000F45")
                              : isDark
                                ? "#f8fafc"
                                : "#334155",
                          }}>
                            {room.filename}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* FILTER MODAL */}
              {mobileModal === "filter" && (
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#94a3b8" : "#64748b", marginBottom: "6px" }}>
                    Search Tile Name
                  </div>
                  <input
                    type="text"
                    placeholder="Search by tile name..."
                    value={tileFilter.search}
                    onChange={(e) =>
                      setTileFilter((prev) => ({ ...prev, search: e.target.value }))
                    }
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                      fontSize: "13px",
                      outline: "none",
                      marginBottom: "12px",
                      background: isDark ? "#1e293b" : "#fff",
                      color: isDark ? "#f8fafc" : "#0f172a",
                    }}
                  />

                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#94a3b8" : "#64748b", marginBottom: "6px" }}>
                    Filter by Tile Size
                  </div>
                  <select
                    value={tileFilter.size}
                    onChange={(e) =>
                      setTileFilter((prev) => ({ ...prev, size: e.target.value }))
                    }
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                      fontSize: "13px",
                      outline: "none",
                      background: isDark ? "#1e293b" : "#fff",
                      color: isDark ? "#f8fafc" : "#0f172a",
                      cursor: "pointer",
                      marginBottom: "12px",
                    }}
                  >
                    <option value="all">All Sizes</option>
                    {tileSizeOptions.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setMobileModal(null)}
                    style={{
                      width: "100%",
                      padding: "10px",
                      background: "#000F45",
                      color: "#fff",
                      borderRadius: "8px",
                      fontWeight: 700,
                      fontSize: "13px",
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    Apply Filter
                  </button>
                </div>
              )}

              {/* GROUT MODAL */}
              {mobileModal === "grout" && (
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 800, color: "#374151", marginBottom: "4px" }}>
                    Grout Size: {tileSettings.groutSize} mm
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={tileSettings.groutSize}
                    onChange={(e) =>
                      setTileSettings((prev) => ({
                        ...prev,
                        groutSize: Number(e.target.value),
                      }))
                    }
                    style={{ width: "100%", marginBottom: "12px" }}
                  />
                  <div style={{ fontSize: "12px", fontWeight: 800, color: "#374151", marginBottom: "6px" }}>
                    Grout Color
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "8px" }}>
                    {GROUT_PRESET_COLORS.map((color) => {
                      const active = (tileSettings.groutColor || "").toLowerCase() === color.toLowerCase();
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            setTileSettings((prev) => ({
                              ...prev,
                              groutColor: color,
                            }))
                          }
                          style={{
                            height: "36px",
                            borderRadius: "8px",
                            background: color,
                            border: active ? "2px solid #000F45" : "1px solid #d1d5db",
                            cursor: "pointer",
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LAYOUT MODAL */}
              {mobileModal === "layout" && (
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 800, color: "#374151", marginBottom: "6px" }}>
                    Layout Mode
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "12px" }}>
                    {LAYOUT_PRESETS.map((layout) => {
                      const active = tileSettings.layout === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setTileSettings((prev) => ({
                              ...prev,
                              layout: layout.id,
                            }))
                          }
                          style={{
                            border: active ? "2px solid #000F45" : "1px solid #d1d5db",
                            borderRadius: "8px",
                            background: "#fff",
                            padding: "6px",
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              height: "28px",
                              borderRadius: "4px",
                              background: layout.bg,
                              backgroundSize: layout.bgSize || "24px 24px",
                            }}
                          />
                          <div style={{ fontSize: "10px", fontWeight: 700, color: active ? "#000F45" : "#6b7280", marginTop: "4px" }}>
                            {layout.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: "12px", fontWeight: 800, color: "#374151", marginBottom: "4px" }}>
                    Tile Direction / Rotation: {tileSettings.rotationDeg || 0}°
                  </div>
                  <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                    {[0, 45, 90, 135, 180].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() =>
                          setTileSettings((prev) => ({
                            ...prev,
                            rotationDeg: deg,
                          }))
                        }
                        style={{
                          flex: 1,
                          padding: "6px",
                          fontSize: "11px",
                          fontWeight: 700,
                          borderRadius: "6px",
                          border: (tileSettings.rotationDeg || 0) === deg ? "1.5px solid #000F45" : "1px solid #d1d5db",
                          background: (tileSettings.rotationDeg || 0) === deg ? "#eef2ff" : "#fff",
                          color: (tileSettings.rotationDeg || 0) === deg ? "#000F45" : "#374151",
                          cursor: "pointer",
                        }}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <DesignModal
          open={designModalOpen}
          meshType={selectedSurfaceType}
          onClose={() => setDesignModalOpen(false)}
          onApply={handleApplyDesign}
          persistedDesigns={selectedDesigns}
          persistedSettings={tileSettings}
        />

        {/* User Upload Popup */}
        {uploadPopupOpen && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: "rgba(0,0,0,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
            }}
            onClick={() => setUploadPopupOpen(false)}
          >
            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "24px",
                width: "400px",
                maxWidth: "90vw",
                maxHeight: "90vh",
                overflowY: "auto",
                position: "relative",
                boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setUploadPopupOpen(false)}
                style={{
                  position: "absolute",
                  top: "16px",
                  right: "16px",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "#64748b",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={20} />
              </button>
              <h3
                style={{
                  margin: "0 0 16px",
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                Upload your tile
              </h3>

              <div style={{ display: "grid", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      color: "#64748b",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                    }}
                  >
                    Tile Name
                  </div>
                  <input
                    type="text"
                    placeholder="Enter tile name..."
                    value={uploadTileName}
                    onChange={(e) => setUploadTileName(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      fontSize: "13px",
                      outline: "none",
                    }}
                  />
                </div>

                <div>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      color: "#64748b",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                    }}
                  >
                    Surface Type
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {["wall", "floor", "both"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setUploadTileSurfaceType(t)}
                        style={{
                          flex: 1,
                          padding: "6px",
                          borderRadius: "6px",
                          border: "1px solid #e2e8f0",
                          background:
                            uploadTileSurfaceType === t ? "#0f172a" : "#fff",
                          color: uploadTileSurfaceType === t ? "#fff" : "#64748b",
                          fontSize: "11px",
                          fontWeight: 700,
                          textTransform: "capitalize",
                          cursor: "pointer",
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      color: "#64748b",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                    }}
                  >
                    Tile Size
                  </div>
                  <select
                    value={uploadTileSizeKey}
                    onChange={(e) => setUploadTileSizeKey(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      fontSize: "13px",
                      outline: "none",
                      background: "#fff",
                      cursor: "pointer",
                    }}
                  >
                    {UPLOAD_TILE_SIZE_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 800,
                      color: "#64748b",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                    }}
                  >
                    File Selection
                  </div>
                  <div
                    style={{
                      border: "2px dashed #e2e8f0",
                      borderRadius: "12px",
                      padding: "20px 16px",
                      textAlign: "center",
                      background: "#f8fafc",
                      cursor: "pointer",
                      position: "relative",
                    }}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setUploadTileFile(e.target.files[0])}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        opacity: 0,
                        cursor: "pointer",
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{
                          width: "40px",
                          height: "40px",
                          background: "#fff",
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                        }}
                      >
                        <Upload size={18} color="#0f172a" />
                      </div>
                      <div
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        {uploadTileFile
                          ? uploadTileFile.name
                          : "Click to select image"}
                      </div>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>
                        PNG, JPG or WebP supported
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await handleUploadTile();
                  if (!uploadingTile) setUploadPopupOpen(false);
                }}
                disabled={uploadingTile || !uploadTileFile}
                style={{
                  width: "100%",
                  padding: "12px",
                  background:
                    uploadingTile || !uploadTileFile ? "#cbd5e1" : "#0f172a",
                  color: "#fff",
                  borderRadius: "12px",
                  fontSize: "14px",
                  fontWeight: 800,
                  border: "none",
                  cursor:
                    uploadingTile || !uploadTileFile ? "not-allowed" : "pointer",
                  transition: "all 0.2s",
                }}
              >
                {uploadingTile ? "Uploading..." : "Confirm Upload"}
              </button>

              <div
                style={{
                  marginTop: "16px",
                  fontSize: "11px",
                  color: "#94a3b8",
                  textAlign: "center",
                }}
              >
                Uploaded tiles will appear in &quot;My Tiles&quot; section.
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        maxHeight: "100%",
        minHeight: 0,
        background: isDark ? "#090d16" : "#f1f5f9",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          minHeight: 0,
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/* Backdrop overlay on small screens when Room Selector is open */}
        {isSmallScreen && !roomSelectorCollapsed && (
          <div
            role="presentation"
            onClick={() => setRoomSelectorCollapsed(true)}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(2px)",
              WebkitBackdropFilter: "blur(2px)",
              zIndex: 30,
            }}
          />
        )}
        {/* Backdrop overlay on small screens when Control Panel is open */}
        {isSmallScreen && controlPanelOpen && (
          <div
            role="presentation"
            onClick={() => setControlPanelOpen(false)}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(2px)",
              WebkitBackdropFilter: "blur(2px)",
              zIndex: 30,
            }}
          />
        )}
        <div
          style={{
            position: isSmallScreen ? "absolute" : "relative",
            left: 0,
            top: 0,
            bottom: 0,
            zIndex: isSmallScreen ? 35 : 1,
            width: roomSelectorCollapsed ? 0 : isMobile ? "100%" : 280,
            minWidth: roomSelectorCollapsed ? 0 : isSmallScreen ? 0 : 280,
            transition: "all 0.2s ease",
            borderRight: roomSelectorCollapsed ? "none" : (isDark ? "1px solid #1e293b" : "1px solid #e2e8f0"),
            background: isDark ? "#111827" : "#fff",
            boxShadow:
              isSmallScreen && !roomSelectorCollapsed
                ? "4px 0 20px rgba(0,0,0,0.15)"
                : "none",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: "12px 10px 8px",
              borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
            }}
          >
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                width: "100%",
                padding: "7px 10px",
                marginBottom: "10px",
                borderRadius: "8px",
                border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                background: isDark ? "#1e293b" : "#f8fafc",
                color: isDark ? "#f8fafc" : "#334155",
                fontSize: "11.5px",
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              <ChevronLeft size={15} color={isDark ? "#94a3b8" : "#475569"} />
              <span>Back to Dashboard</span>
            </button>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "8px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 800,
                  color: isDark ? "#94a3b8" : "#64748b",
                }}
              >
                Room category
              </div>
              {isSmallScreen && (
                <button
                  type="button"
                  onClick={() => setRoomSelectorCollapsed(true)}
                  style={{
                    border: "none",
                    background: isDark ? "#1e293b" : "#f1f5f9",
                    color: isDark ? "#94a3b8" : "#475569",
                    borderRadius: "6px",
                    width: "24px",
                    height: "24px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {/* <button
              type="button"
              onClick={() => navigate("/panorama")}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(135deg, #0d9488 0%, #0f766e 100%)",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "11px",
                marginBottom: "10px",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(13, 148, 136, 0.25)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span>🌐</span>
                <span>3D Panoramic Rooms</span>
              </div>
              <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "12px", background: "rgba(0,0,0,0.25)" }}>
                View 3D →
              </span>
            </button> */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "6px",
              }}
            >
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  style={{
                    border:
                      activeCategory === cat
                        ? (isDark ? "1px solid #38bdf8" : "1px solid #000F45")
                        : isDark
                          ? "1px solid #334155"
                          : "1px solid #e2e8f0",
                    background: activeCategory === cat ? (isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff") : (isDark ? "#1e293b" : "#fff"),
                    color: activeCategory === cat ? (isDark ? "#38bdf8" : "#000F45") : (isDark ? "#e2e8f0" : "#475569"),
                    borderRadius: "8px",
                    padding: "6px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {labelCategory(cat)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ padding: "10px", overflowY: "auto", flex: 1 }}>
            {loading ? (
              <div style={{ fontSize: "12px", color: isDark ? "#94a3b8" : "#94a3b8" }}>
                Loading rooms...
              </div>
            ) : roomImages.length ? (
              roomImages.map((room) => {
                const isSelected = selectedRoom?.filename === room.filename;
                const isDeleting = deletingRoomId === room.filename;
                return (
                  <div
                    key={room.filename}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectRoom(room)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectRoom(room);
                      }
                    }}
                    style={{
                      width: "100%",
                      border: isSelected
                        ? (isDark ? "2px solid #38bdf8" : "2px solid #000F45")
                        : isDark
                          ? "1px solid #334155"
                          : "1px solid #e2e8f0",
                      borderRadius: "12px",
                      marginBottom: "8px",
                      background: isSelected
                        ? (isDark ? "rgba(0, 15, 69, 0.15)" : "#eef2ff")
                        : (isDark ? "#1e293b" : "#fff"),
                      padding: "6px",
                      textAlign: "left",
                      cursor: "pointer",
                      position: "relative",
                    }}
                  >
                    <img
                      src={room.url}
                      alt={room.filename}
                      style={{
                        width: "100%",
                        height: "110px",
                        objectFit: "cover",
                        borderRadius: "8px",
                        marginBottom: "6px",
                      }}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = PLACEHOLDER_ROOM_THUMB;
                      }}
                    />
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: isSelected
                          ? (isDark ? "#38bdf8" : "#000F45")
                          : isDark
                            ? "#f8fafc"
                            : "#334155",
                      }}
                    >
                      {room.filename}
                    </div>
                    {isSuperAdmin && room.source !== "local" && (
                      <button
                        type="button"
                        aria-label="Delete room"
                        disabled={isDeleting}
                        onClick={(e) => handleDeleteRoom(room, e)}
                        style={{
                          position: "absolute",
                          top: "10px",
                          right: "10px",
                          border: "none",
                          background: "rgba(15,23,42,0.65)",
                          color: "#fff",
                          borderRadius: "6px",
                          width: "22px",
                          height: "22px",
                          cursor: isDeleting ? "wait" : "pointer",
                          fontSize: "12px",
                        }}
                      >
                        {isDeleting ? "..." : "×"}
                      </button>
                    )}
                  </div>
                );
              })
            ) : (
              <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                No rooms in this category.
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            position: "relative",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {roomImageUrl ? (
            <>
              <div
                ref={canvasContainerRef}
                style={{
                  flex: 1,
                  minHeight: 0,
                  position: "relative",
                  display: "flex",
                  alignItems: "stretch",
                  justifyContent: "stretch",
                  padding: "4px 8px",
                  overflow: "hidden",
                  gap: 0,
                }}
              >
                {/* Engine: always mounted so we can getDataURL and measure; hidden when in compare mode */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "100%",
                    minHeight: 0,
                    minWidth: 0,
                    visibility: isCompareMode ? "hidden" : "visible",

                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: 1,

                    maxWidth: "100%",
                    maxHeight: "100%",
                    margin: "0 auto",

                    overflow: "hidden",
                    borderRadius: "16px",

                    background: "transparent",

                    border: "none",

                    boxShadow: "none",

                    transition: "all .25s ease",
                  }}
                >
                  <RoomCanvasEngine
                    ref={engineRef}
                    key={`${roomImageUrl}-${roomConfig ? "cfg" : "plain"}-${psdBuffer ? "psd" : "nopsd"
                      }`}
                    roomImageUrl={roomImageUrl}
                    roomConfig={roomConfig}
                    psdBuffer={psdBuffer}
                    surfaceOverlayEnabled
                    onSurfacesReady={handleSurfacesReady}
                    onError={(err) => console.warn("Engine error:", err)}
                  />
                </div>

                {isCompareMode && compareDesignDataUrl && (
                  <div
                    ref={compareContainerRef}
                    style={{
                      position: "absolute",
                      top: "clamp(8px, 2vw, 24px)",
                      right: "clamp(8px, 2vw, 24px)",
                      bottom: "clamp(8px, 2vw, 24px)",
                      left: "clamp(8px, 2vw, 24px)",
                      borderRadius: "clamp(12px, 2vw, 20px)",
                      overflow: "hidden",
                      background: "rgba(30, 41, 59, 0.85)",
                      display: "flex",
                      alignItems: "stretch",
                      justifyContent: "stretch",
                      zIndex: 1,
                      // 🔮 GLASS EFFECT FOR COMPARE
                      backdropFilter: "blur(15px)",
                      WebkitBackdropFilter: "blur(15px)",
                      border: "1.5px solid rgba(255, 255, 255, 0.1)",
                      boxShadow: "0 20px 60px rgba(0, 0, 0, 0.25)",
                      touchAction: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                    }}
                  >
                    <img
                      src={roomImageUrl}
                      alt="Original"
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        pointerEvents: "none",
                        userSelect: "none",
                        WebkitUserSelect: "none",
                      }}
                    />
                    <img
                      ref={desktopCompareOverlayImgRef}
                      src={compareDesignDataUrl}
                      alt="With tiles"
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        pointerEvents: "none",
                        userSelect: "none",
                        WebkitUserSelect: "none",
                        willChange: "clip-path",
                        clipPath: `inset(0 0 0 ${compareDividerPercent}%)`,
                        WebkitClipPath: `inset(0 0 0 ${compareDividerPercent}%)`,
                      }}
                    />
                    <div
                      ref={desktopCompareHandleRef}
                      role="slider"
                      aria-valuenow={compareDividerPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      tabIndex={0}
                      onMouseDown={(e) => {
                        isDraggingCompareRef.current = true;
                        if (e.cancelable) e.preventDefault();
                        e.stopPropagation();
                      }}
                      onTouchStart={(e) => {
                        isDraggingCompareRef.current = true;
                        if (e.cancelable) e.preventDefault();
                        e.stopPropagation();
                      }}
                      style={{
                        position: "absolute",
                        left: `${compareDividerPercent}%`,
                        top: 0,
                        bottom: 0,
                        width: "clamp(3px, 0.4vw, 6px)",
                        marginLeft: "clamp(-1.5px, -0.2vw, -3px)",
                        background: "rgba(15, 23, 42, 0.9)",
                        backdropFilter: "blur(10px)",
                        WebkitBackdropFilter: "blur(10px)",
                        cursor: "col-resize",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 10,
                        touchAction: "none",
                        userSelect: "none",
                        WebkitUserSelect: "none",
                        boxShadow: "0 0 12px rgba(0, 0, 0, 0.5)",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          transform: "translate(-50%, -50%)",
                          width: "clamp(28px, 4vw, 40px)",
                          height: "clamp(28px, 4vw, 40px)",
                          borderRadius: "50%",
                          background: "rgba(15, 23, 42, 0.95)",
                          backdropFilter: "blur(12px)",
                          WebkitBackdropFilter: "blur(12px)",
                          border: "2px solid rgba(255, 255, 255, 0.4)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 2,
                          boxShadow:
                            "0 4px 12px rgba(0, 0, 0, 0.4), inset 0 1px 2px rgba(255, 255, 255, 0.15)",
                        }}
                      >
                        <ChevronLeft size={14} color="#fff" strokeWidth={2.5} />
                        <ChevronRight
                          size={14}
                          color="#fff"
                          strokeWidth={2.5}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {!!surfaces.length && (
                  <SurfaceIndicator
                    surfaces={surfaces}
                    selectedId={activeSurfaceId}
                    hoveredId={hoveredSurfaceId}
                    imageSize={imageSize}
                    canvasRect={canvasRect}
                    canvasOffset={canvasOffset}
                    onHover={handleIndicatorHover}
                    onClick={handleIndicatorClick}
                  />
                )}



                {/* Desktop Top Header Bar: Show Change Room button ONLY if both sidebars are collapsed */}
                <div
                  style={{
                    position: "absolute",
                    top: "clamp(8px, 1.5vw, 18px)",
                    left: "clamp(8px, 1.5vw, 18px)",
                    zIndex: 20,
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    maxWidth: "calc(100% - 100px)",
                  }}
                >
                  {roomSelectorCollapsed && !controlPanelOpen && (
                    <button
                      type="button"
                      onClick={() => setRoomSelectorCollapsed(false)}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "20px",
                        background: "rgba(15, 23, 42, 0.85)",
                        backdropFilter: "blur(12px)",
                        WebkitBackdropFilter: "blur(12px)",
                        border: "1px solid rgba(255, 255, 255, 0.25)",
                        color: "#ffffff",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
                        transition: "all 0.2s ease",
                        flexShrink: 0,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(15, 23, 42, 0.98)";
                        e.currentTarget.style.transform = "scale(1.02)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(15, 23, 42, 0.85)";
                        e.currentTarget.style.transform = "scale(1)";
                      }}
                    >
                      <ChevronLeft size={16} color="#ffffff" />
                      <span>Change Room</span>
                    </button>
                  )}

                  {!isCompareMode && (
                    <div
                      style={{
                        padding: "8px 14px",
                        borderRadius: "12px",
                        border: "1px solid rgba(255, 255, 255, 0.25)",
                        background: "rgba(15, 23, 42, 0.45)",
                        backdropFilter: "blur(12px)",
                        WebkitBackdropFilter: "blur(12px)",
                        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.15)",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#f1f5f9",
                        pointerEvents: "none",
                        letterSpacing: "0.3px",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {activeSurfaceLabel
                        ? `Editing ${activeSurfaceLabel} | Selected surfaces: ${selectedSurfaceIds.length}`
                        : surfaces.length
                          ? "Click wall or floor indicator to open design options."
                          : "Detecting surfaces..."}
                    </div>
                  )}
                </div>

                {/* Floating action buttons on small screens when sidebars are collapsed */}
                {isSmallScreen && (
                  <div
                    style={{
                      position: "absolute",
                      bottom: "16px",
                      right: "16px",
                      zIndex: 25,
                      display: "flex",
                      gap: "8px",
                      pointerEvents: "auto",
                    }}
                  >
                    {roomSelectorCollapsed && (
                      <button
                        type="button"
                        onClick={() => setRoomSelectorCollapsed(false)}
                        style={{
                          padding: "8px 14px",
                          background: "#0f172a",
                          color: "#fff",
                          borderRadius: "20px",
                          fontSize: "12px",
                          fontWeight: 700,
                          border: "none",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        Rooms
                      </button>
                    )}
                    {!controlPanelOpen && (
                      <button
                        type="button"
                        onClick={() => setControlPanelOpen(true)}
                        style={{
                          padding: "8px 14px",
                          background: "#000F45",
                          color: "#fff",
                          borderRadius: "20px",
                          fontSize: "12px",
                          fontWeight: 700,
                          border: "none",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        Controls
                      </button>
                    )}
                  </div>
                )}

              </div>
            </>
          ) : (
            <div
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "column",
                color: "#64748b",
                position: "relative",
              }}
            >
              {roomSelectorCollapsed && (
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  style={{
                    position: "absolute",
                    top: "16px",
                    left: "16px",
                    padding: "8px 16px",
                    borderRadius: "20px",
                    background: "#0f172a",
                    color: "#fff",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  }}
                >
                  <ChevronLeft size={16} />
                  <span>Back to Dashboard</span>
                </button>
              )}
              <ImagePlus
                size={48}
                style={{ opacity: 0.3, marginBottom: "10px" }}
              />
              <p style={{ fontSize: "14px", fontWeight: 700 }}>
                Select a room from category list
              </p>
            </div>
          )}
        </div>

        {controlPanelOpen && (
          <div
            style={{
              position: isSmallScreen ? "absolute" : "relative",
              right: 0,
              top: 0,
              bottom: 0,
              zIndex: isSmallScreen ? 35 : 1,
              width: isSmallScreen
                ? isMobile
                  ? "100%"
                  : "320px"
                : 320,
              maxWidth: "100%",
              borderLeft: isDark ? "1px solid #1e293b" : "1px solid #e2e8f0",
              background: isDark ? "#111827" : "#fff",
              boxShadow: isSmallScreen ? "-4px 0 20px rgba(0,0,0,0.15)" : "none",
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              height: "100%",
              boxSizing: "border-box",
              overflowX: "hidden",
            }}
          >
            <div
              style={{
                padding: "10px 12px",
                borderBottom: isDark ? "1px solid #1e293b" : "1px solid #e2e8f0",
                background: isDark ? "#0f172a" : "#f8fafc",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              {/* Top Action Toolbar Row — Right Tile Selected Side */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "6px",
                  flexWrap: "nowrap",
                  width: "100%",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setRoomSelectorCollapsed(false);
                    setControlPanelOpen(false);
                  }}
                  title="Back to Change Room"
                  style={{
                    border: isDark ? "1px solid #334155" : "1px solid #cbd5e1",
                    background: isDark ? "#1e293b" : "#ffffff",
                    color: isDark ? "#f8fafc" : "#0f172a",
                    borderRadius: "6px",
                    padding: "4px 7px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "3px",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff";
                    e.currentTarget.style.borderColor = isDark ? "#38bdf8" : "#000F45";
                    e.currentTarget.style.color = isDark ? "#38bdf8" : "#000F45";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isDark ? "#1e293b" : "#ffffff";
                    e.currentTarget.style.borderColor = isDark ? "#334155" : "#cbd5e1";
                    e.currentTarget.style.color = isDark ? "#f8fafc" : "#0f172a";
                  }}
                >
                  <ChevronLeft size={13} />
                  <span>Change Room</span>
                </button>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    flexWrap: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  <button
                    type="button"
                    onClick={handleToggleCompareMode}
                    style={{
                      padding: "4px 7px",
                      border: isCompareMode ? "none" : (isDark ? "1px solid #334155" : "1px solid #cbd5e1"),
                      borderRadius: "6px",
                      background: isCompareMode ? "#000F45" : (isDark ? "#1e293b" : "#ffffff"),
                      color: isCompareMode ? "#ffffff" : (isDark ? "#f8fafc" : "#0f172a"),
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {isCompareMode ? "Exit" : "Compare"}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPNG}
                    disabled={downloading4K}
                    title="Download 4K PNG"
                    style={{
                      padding: "4px 7px",
                      border: isDark ? "1px solid #334155" : "1px solid #cbd5e1",
                      borderRadius: "6px",
                      background: isDark ? "#1e293b" : "#ffffff",
                      color: isDark ? "#f8fafc" : "#0f172a",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: downloading4K ? "wait" : "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      whiteSpace: "nowrap",
                      opacity: downloading4K ? 0.7 : 1,
                    }}
                  >
                    <Download size={11} /> {downloading4K ? "Downloading 4K..." : "PNG"}
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    title="Reset visualizer"
                    style={{
                      border: isDark ? "1px solid #334155" : "1px solid #cbd5e1",
                      borderRadius: "6px",
                      background: isDark ? "#1e293b" : "#ffffff",
                      color: isDark ? "#94a3b8" : "#475569",
                      cursor: "pointer",
                      width: "24px",
                      height: "24px",
                      padding: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <RotateCcw size={12} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setControlPanelOpen(false)}
                    title="Close panel"
                    style={{
                      border: "none",
                      background: isDark ? "#1e293b" : "#e2e8f0",
                      color: isDark ? "#94a3b8" : "#475569",
                      borderRadius: "6px",
                      width: "24px",
                      height: "24px",
                      padding: 0,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Surface Title & Details */}
              <div>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: 800,
                    color: isDark ? "#f8fafc" : "#0f172a",
                  }}
                >
                  {activeSurfaceLabel || "Surface options"}
                </div>
                <div style={{ fontSize: "11px", color: isDark ? "#94a3b8" : "#64748b" }}>
                  Wall and floor are edited independently
                </div>
              </div>
            </div>
            <div
              style={{
                padding: "8px 10px",
                borderBottom: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
                display: "grid",
                gridTemplateColumns: selectedSurfaceType === "wall" ? "repeat(5,minmax(0,1fr))" : "repeat(4,minmax(0,1fr))",
                gap: "4px",
                background: isDark ? "#0f172a" : "#f8fafc",
              }}
            >
              {[
                { id: "design", label: "Design" },
                ...(selectedSurfaceType === "wall"
                  ? [{ id: "paint", label: "Paint" }]
                  : []),
                { id: "layout", label: "Layout" },
                { id: "grout", label: "Grout" },
                { id: "product", label: "Product" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSideTab(tab.id)}
                  style={{
                    border:
                      sideTab === tab.id
                        ? (isDark ? "1px solid #38bdf8" : "1px solid #000F45")
                        : isDark
                          ? "1px solid #334155"
                          : "1px solid #e2e8f0",
                    background: sideTab === tab.id ? (isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff") : (isDark ? "#1e293b" : "#fff"),
                    color: sideTab === tab.id ? (isDark ? "#38bdf8" : "#000F45") : (isDark ? "#e2e8f0" : "#6b7280"),
                    borderRadius: "8px",
                    padding: "6px 2px",
                    fontSize: "10.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                    textAlign: "center",
                    textOverflow: "ellipsis",
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                overflowX: "hidden",
                padding: "10px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                boxSizing: "border-box",
                width: "100%",
              }}
            >
              {sideTab === "design" && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "8px",
                    }}
                  >
                    {surfaces.map((surface) => {
                      const selected = selectedSurfaceIds.includes(surface.id);
                      return (
                        <button
                          key={surface.id}
                          type="button"
                          onClick={() => handleIndicatorClick(surface.id)}
                          style={{
                            border: selected
                              ? (isDark ? "1px solid #38bdf8" : "1px solid #000F45")
                              : isDark
                                ? "1px solid #334155"
                                : "1px solid #e2e8f0",
                            background: selected ? (isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff") : (isDark ? "#1e293b" : "#fff"),
                            color: selected ? (isDark ? "#38bdf8" : "#000F45") : (isDark ? "#e2e8f0" : "#475569"),
                            borderRadius: "8px",
                            padding: "7px",
                            fontSize: "12px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {surface.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Tile upload: unified button opening the tile upload modal */}
                  {!isGuest && canUploadTiles && (
                    <button
                      type="button"
                      onClick={() => setUploadPopupOpen(true)}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "10px",
                        border: "1.5px dashed #000F45",
                        background: isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff",
                        color: "#000F45",
                        fontSize: "13px",
                        fontWeight: 800,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        boxSizing: "border-box",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <Upload size={16} /> Upload your tile
                    </button>
                  )}

                  {tilePickerMode === "dropdown" && (
                    <>
                      <select
                        value={tileFilter.size}
                        onChange={(e) =>
                          setTileFilter((f) => ({ ...f, size: e.target.value }))
                        }
                        style={{
                          border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "8px",
                          fontSize: "13px",
                          width: "100%",
                          maxWidth: "100%",
                          boxSizing: "border-box",
                          background: isDark ? "#1e293b" : "#fff",
                          color: isDark ? "#f8fafc" : "#0f172a",
                        }}
                      >
                        <option value="all">All sizes</option>
                        {tileSizeOptions.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                      <input
                        value={tileFilter.search}
                        onChange={(e) =>
                          setTileFilter((f) => ({
                            ...f,
                            search: e.target.value,
                          }))
                        }
                        placeholder="Search by tile names"
                        style={{
                          border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "6px 8px",
                          fontSize: "13px",
                          width: "100%",
                          maxWidth: "100%",
                          boxSizing: "border-box",
                          background: isDark ? "#1e293b" : "#fff",
                          color: isDark ? "#f8fafc" : "#0f172a",
                        }}
                      />
                    </>
                  )}
                  {tileLoading ? (
                    <div style={{ fontSize: "12px", color: isDark ? "#94a3b8" : "#94a3b8" }}>
                      Loading tiles...
                    </div>
                  ) : (tilePickerMode === "dropdown"
                    ? filteredTiles
                    : tileLibrary.filter(
                      (t) =>
                        t.surfaceType === "both" ||
                        t.surfaceType === selectedSurfaceType,
                    )
                  ).length ? (
                    (tilePickerMode === "dropdown"
                      ? filteredTiles
                      : tileLibrary.filter(
                        (t) =>
                          t.surfaceType === "both" ||
                          t.surfaceType === selectedSurfaceType,
                      )
                    ).map((tile) => {
                      const selected = selectedDesigns.some((d) => {
                        const dId = d._id || d.id;
                        const tId = tile._id || tile.id;
                        return dId && tId && dId === tId;
                      });
                      return (
                        <div
                          key={tile.id || tile.name}
                          style={{ position: "relative" }}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectTile(tile)}
                            style={{
                              width: "100%",
                              maxWidth: "100%",
                              boxSizing: "border-box",
                              display: "flex",
                              gap: "10px",
                              alignItems: "center",
                              border: selected
                                ? (isDark ? "2px solid #38bdf8" : "2px solid #000F45")
                                : isDark
                                  ? "1px solid #334155"
                                  : "1px solid #e2e8f0",
                              background: selected
                                ? (isDark ? "rgba(0, 15, 69, 0.25)" : "#eef2ff")
                                : (isDark ? "#1e293b" : "#fff"),
                              borderRadius: "12px",
                              padding: "8px",
                              textAlign: "left",
                              cursor: "pointer",
                            }}
                          >
                            <img
                              src={tile.image}
                              alt={tile.name}
                              style={{
                                width: "64px",
                                height: "64px",
                                borderRadius: "8px",
                                objectFit: "cover",
                                flexShrink: 0,
                              }}
                            />
                            <div style={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
                              <div
                                style={{
                                  fontSize: "12px",
                                  fontWeight: 800,
                                  color: selected
                                    ? (isDark ? "#38bdf8" : "#000F45")
                                    : isDark
                                      ? "#f8fafc"
                                      : "#334155",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {tile.name}
                              </div>
                              <div
                                style={{ fontSize: "11px", color: isDark ? "#94a3b8" : "#64748b" }}
                              >
                                {tile.sizeLabel}
                              </div>
                            </div>
                          </button>
                          {!isGuest && canDeleteOwnTiles && tile.canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTile(tile)}
                              title="Delete (only your uploaded tile)"
                              style={{
                                position: "absolute",
                                top: "10px",
                                right: "10px",
                                width: "22px",
                                height: "22px",
                                borderRadius: "999px",
                                border: "none",
                                background: "rgba(15,23,42,0.65)",
                                color: "#ffffff",
                                fontSize: "13px",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                      No tiles available.
                    </div>
                  )}
                  {!!selectedDesigns.length && (
                    <div
                      style={{
                        border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                        borderRadius: "8px",
                        padding: "8px",
                        background: isDark ? "#0f172a" : "#f8fafc",
                        display: "grid",
                        gap: "6px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: isDark ? "#94a3b8" : "#475569",
                        }}
                      >
                        Selected order (swappable)
                      </div>
                      {activeCategory === "bathroom" &&
                        selectedSurfaceType !== "floor" ? (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "10px",
                              color: isDark ? "#94a3b8" : "#64748b",
                              flex: "1 1 180px",
                            }}
                          >
                            1 = bottom row, last = top. Each entry is one full
                            row of that tile (grout aligned). Same tile can
                            repeat.
                          </div>
                          <button
                            type="button"
                            onClick={handleUndoLastBathroomRow}
                            style={{
                              border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                              background: isDark ? "#1e293b" : "#fff",
                              borderRadius: "8px",
                              fontSize: "11px",
                              padding: "6px 10px",
                              cursor: "pointer",
                              fontWeight: 600,
                              color: isDark ? "#f8fafc" : "#374151",
                            }}
                          >
                            Undo last row
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: "10px", color: isDark ? "#94a3b8" : "#64748b" }}>
                          1 = bottom band, last = top. Use ↑↓ to reorder. Rows =
                          share of height (2 + 1 = 66% / 33%).
                        </div>
                      )}
                      {selectedDesigns.map((design, index) => {
                        const designKey = design.layerId || design.name;
                        const rows =
                          tileSettings.tileSpans?.[designKey]?.weight ?? 1;
                        const totalRows = selectedDesigns.reduce(
                          (s, d) =>
                            s +
                            (tileSettings.tileSpans?.[d.layerId || d.name]
                              ?.weight ?? 1),
                          0,
                        );
                        const pct =
                          totalRows > 0
                            ? Math.round((rows / totalRows) * 100)
                            : 0;
                        const bathroomWallRows =
                          activeCategory === "bathroom" &&
                          selectedSurfaceType !== "floor";
                        return (
                          <div
                            key={design.layerId || `${design.name}-${index}`}
                            style={{
                              border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                              borderRadius: "8px",
                              padding: "6px 8px",
                              background: isDark ? "#1e293b" : "#fff",
                              display: "flex",
                              flexDirection: "column",
                              gap: "6px",
                            }}
                          >
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1fr auto",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: isDark ? "#f8fafc" : "#334155",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                  fontWeight: 700,
                                }}
                              >
                                {index + 1}. {design.name}
                              </div>
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button
                                  type="button"
                                  onClick={() => handleSwapDesign(index, -1)}
                                  disabled={index === 0}
                                  style={{
                                    border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                                    background: isDark ? "#0f172a" : "#fff",
                                    color: isDark ? "#f8fafc" : "#334155",
                                    borderRadius: "6px",
                                    fontSize: "10px",
                                    padding: "2px 6px",
                                    cursor:
                                      index === 0 ? "not-allowed" : "pointer",
                                  }}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSwapDesign(index, 1)}
                                  disabled={
                                    index === selectedDesigns.length - 1
                                  }
                                  style={{
                                    border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                                    background: isDark ? "#0f172a" : "#fff",
                                    color: isDark ? "#f8fafc" : "#334155",
                                    borderRadius: "6px",
                                    fontSize: "10px",
                                    padding: "2px 6px",
                                    cursor:
                                      index === selectedDesigns.length - 1
                                        ? "not-allowed"
                                        : "pointer",
                                  }}
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDesign(index)}
                                  style={{
                                    border: "1px solid #fecaca",
                                    background: "#fff1f2",
                                    color: "#e11d48",
                                    borderRadius: "6px",
                                    fontSize: "10px",
                                    padding: "2px 6px",
                                    cursor: "pointer",
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            </div>
                            {!bathroomWallRows && (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  fontSize: "10px",
                                }}
                              >
                                <span
                                  style={{ color: "#64748b", minWidth: "42px" }}
                                >
                                  Rows:
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={rows}
                                  onChange={(e) => {
                                    const v = Math.max(
                                      1,
                                      Math.min(
                                        10,
                                        parseInt(e.target.value, 10) || 1,
                                      ),
                                    );
                                    handleUpdateTileSpan(
                                      designKey,
                                      "weight",
                                      v,
                                    );
                                  }}
                                  style={{
                                    width: "48px",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "6px",
                                    padding: "4px 6px",
                                    fontSize: "11px",
                                  }}
                                  title="Row units: higher = more height"
                                />
                                <span style={{ color: "#94a3b8" }}>
                                  → {pct}%
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {sideTab === "paint" && selectedSurfaceType === "wall" && (
                <>
                  <div
                    style={{
                      fontSize: "14px",
                      fontWeight: 800,
                      color: "#374151",
                      marginBottom: "4px",
                    }}
                  >
                    Paint&apos;s Option
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#6b7280",
                      marginBottom: "8px",
                    }}
                  >
                    Apply a single paint tone over the active wall or floor.
                    This is a flat color overlay without tile texture.
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4,minmax(0,1fr))",
                      gap: "8px",
                    }}
                  >
                    {PAINT_PRESET_COLORS.map((color) => {
                      const active =
                        (tileSettings.solidColor || "").toLowerCase() ===
                        color.toLowerCase();
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => {
                            // When paint is chosen, clear tiles for this surface and
                            // apply only the solid color overlay.
                            setTileSettings((prev) => ({
                              ...prev,
                              solidColor: color,
                            }));
                            setSelectedDesigns([]);
                          }}
                          style={{
                            width: "100%",
                            paddingBottom: "100%",
                            borderRadius: "10px",
                            background: color,
                            border: active
                              ? "2px solid #000F45"
                              : "1px solid #d1d5db",
                            cursor: "pointer",
                            position: "relative",
                          }}
                          title={color}
                        >
                          <span
                            style={{
                              position: "absolute",
                              inset: 0,
                              borderRadius: "10px",
                              boxShadow: active
                                ? "0 0 0 1px rgba(248,113,113,0.7)"
                                : "none",
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: "10px",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#6b7280" }}>
                      {tileSettings.solidColor
                        ? "Paint applied to this surface."
                        : "No paint applied. Tiles will render normally."}
                    </div>
                    {tileSettings.solidColor && (
                      <button
                        type="button"
                        onClick={() =>
                          setTileSettings((prev) => ({
                            ...prev,
                            solidColor: null,
                          }))
                        }
                        style={{
                          border: "1px solid #e5e7eb",
                          background: "#fff",
                          borderRadius: "999px",
                          padding: "4px 10px",
                          fontSize: "11px",
                          color: "#374151",
                          cursor: "pointer",
                        }}
                      >
                        Clear paint
                      </button>
                    )}
                  </div>
                </>
              )}

              {sideTab === "layout" && (
                <>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#374151",
                    }}
                  >
                    Layout Mode
                  </div>
                  {(activeCategory === "bathroom" ||
                    activeCategory === "kitchen") && (
                      <div
                        style={{
                          fontSize: "10px",
                          color: "#0f766e",
                          marginBottom: "6px",
                          lineHeight: 1.35,
                        }}
                      >
                        {selectedSurfaceType === "floor"
                          ? "Floor: one tile at a time, full surface (straight). Grout scales with that tile’s real size (e.g. 200×200 mm)."
                          : activeCategory === "bathroom"
                            ? "Bathroom wall: each tile click adds one horizontal row (bottom → top) on the calibrated 18′×10′ wall; the wall is not auto-filled."
                            : "Kitchen wall: one stack of rows (bottom → top), wainscot style — not tiled over the full wall unless you raise “Max tile courses”."}
                      </div>
                    )}
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginBottom: "6px",
                    }}
                  >
                    {activeCategory === "bathroom" &&
                      selectedSurfaceType !== "floor"
                      ? "List order: 1 = bottom row, last = top. Reorder with ↑↓ or use Undo last row."
                      : 'List order: 1 = bottom band, last = top. Set "Rows" per tile in Design (1–10) for band share.'}
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0,1fr))",
                      gap: "8px",
                    }}
                  >
                    {LAYOUT_PRESETS.map((layout) => {
                      const active = tileSettings.layout === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setTileSettings((prev) => ({
                              ...prev,
                              layout: layout.id,
                            }))
                          }
                          title={layout.label}
                          style={{
                            border: active
                              ? "2px solid #000F45"
                              : "1px solid #d1d5db",
                            borderRadius: "8px",
                            background: "#fff",
                            padding: "4px",
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              height: "34px",
                              borderRadius: "6px",
                              background: layout.bg,
                              backgroundSize: layout.bgSize || "24px 24px",
                            }}
                          />
                          <div
                            style={{
                              marginTop: "4px",
                              fontSize: "10px",
                              fontWeight: 700,
                              color: active ? "#000F45" : "#6b7280",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {layout.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {activeCategory === "kitchen" &&
                    selectedSurfaceType !== "floor" &&
                    (tileSettings.layout === "row" ||
                      tileSettings.layout === "stack") && (
                      <div style={{ marginTop: "12px" }}>
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: 800,
                            color: "#374151",
                          }}
                        >
                          Max tile courses (10′ wall)
                        </div>
                        <div
                          style={{
                            fontSize: "10px",
                            color: "#94a3b8",
                            marginBottom: "4px",
                            lineHeight: 1.35,
                          }}
                        >
                          Default 0: one row-stack on the wall (Design: pick
                          several tiles row-by-row; click the same tile again to
                          duplicate a row). Raise the slider to repeat the whole
                          stack upward and cap courses.
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#64748b",
                            marginBottom: "4px",
                          }}
                        >
                          {tileSettings.wallMaxTileCourses === 0
                            ? "One stack only"
                            : `${tileSettings.wallMaxTileCourses} courses max (repeat stack)`}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={32}
                          step={1}
                          value={
                            tileSettings.wallMaxTileCourses == null
                              ? 0
                              : tileSettings.wallMaxTileCourses
                          }
                          onChange={(e) =>
                            setTileSettings((prev) => ({
                              ...prev,
                              wallMaxTileCourses: Number(e.target.value),
                            }))
                          }
                          style={{ width: "100%" }}
                        />
                      </div>
                    )}
                  <div
                    style={{
                      marginTop: "12px",
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#374151",
                    }}
                  >
                    Repeat on surface
                  </div>
                  <div
                    style={{
                      fontSize: "10px",
                      color: "#94a3b8",
                      marginBottom: "6px",
                    }}
                  >
                    Auto (0) uses {ROOM_CALIBRATION_FT.horizontalSpan}′ ×{" "}
                    {ROOM_CALIBRATION_FT.verticalSpan}′ wall/floor calibration
                    and tile size.
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    Rows:{" "}
                    {tileSettings.rowCount == null ||
                      tileSettings.rowCount === 0
                      ? "Auto (fill)"
                      : tileSettings.rowCount}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={
                      tileSettings.rowCount == null ? 0 : tileSettings.rowCount
                    }
                    onChange={(e) =>
                      setTileSettings((prev) => ({
                        ...prev,
                        rowCount: Number(e.target.value),
                      }))
                    }
                    style={{ width: "100%", marginBottom: "8px" }}
                  />
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    Columns:{" "}
                    {tileSettings.columnCount == null ||
                      tileSettings.columnCount === 0
                      ? "Auto (fill)"
                      : tileSettings.columnCount}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={
                      tileSettings.columnCount == null
                        ? 0
                        : tileSettings.columnCount
                    }
                    onChange={(e) =>
                      setTileSettings((prev) => ({
                        ...prev,
                        columnCount: Number(e.target.value),
                      }))
                    }
                    style={{ width: "100%" }}
                  />
                  <div
                    style={{
                      fontSize: "10px",
                      color: "#94a3b8",
                      marginTop: "4px",
                    }}
                  >
                    Straight / brick / grid: 0 = auto repeats from calibration;
                    2+ fixes row or column count. Stack / row: 1 = single
                    stacked band (see tile row weights).
                  </div>

                  <div
                    style={{
                      marginTop: "14px",
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#374151",
                    }}
                  >
                    Tile Direction / Rotation
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    Angle: {tileSettings.rotationDeg || 0}°
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={15}
                    value={tileSettings.rotationDeg || 0}
                    onChange={(e) =>
                      setTileSettings((prev) => ({
                        ...prev,
                        rotationDeg: Number(e.target.value),
                      }))
                    }
                    style={{ width: "100%", marginBottom: "6px" }}
                  />
                  <div
                    style={{
                      display: "flex",
                      gap: "4px",
                      flexWrap: "wrap",
                      marginBottom: "6px",
                    }}
                  >
                    {[0, 45, 90, 135, 180].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() =>
                          setTileSettings((prev) => ({
                            ...prev,
                            rotationDeg: deg,
                          }))
                        }
                        style={{
                          padding: "2px 8px",
                          fontSize: "10px",
                          fontWeight: 600,
                          borderRadius: "4px",
                          border:
                            (tileSettings.rotationDeg || 0) === deg
                              ? "1.5px solid #000F45"
                              : "1px solid #d1d5db",
                          background:
                            (tileSettings.rotationDeg || 0) === deg
                              ? "#eef2ff"
                              : "#fff",
                          color:
                            (tileSettings.rotationDeg || 0) === deg
                              ? "#000F45"
                              : "#374151",
                          cursor: "pointer",
                        }}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </>
              )}

              {sideTab === "grout" && (
                <>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#374151",
                    }}
                  >
                    Choose Grout Size
                  </div>
                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                    Grout: {tileSettings.groutSize} mm — scaled using each
                    tile&apos;s real size (e.g. 200×200 mm). Small formats often
                    look best at 2–4 mm.
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={tileSettings.groutSize}
                    onChange={(e) =>
                      setTileSettings((prev) => ({
                        ...prev,
                        groutSize: Number(e.target.value),
                      }))
                    }
                    style={{ width: "100%" }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTileSettings((prev) => ({ ...prev, groutSize: 0 }))
                    }
                    style={{
                      border: "1px solid #d1d5db",
                      background: "#fff",
                      borderRadius: "6px",
                      padding: "4px 8px",
                      fontSize: "11px",
                      color: "#4b5563",
                      width: "fit-content",
                      cursor: "pointer",
                    }}
                  >
                    No Grout
                  </button>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#374151",
                    }}
                  >
                    Grout Color
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                      gap: "8px",
                    }}
                  >
                    {GROUT_PRESET_COLORS.map((color) => {
                      const active =
                        (tileSettings.groutColor || "").toLowerCase() ===
                        color.toLowerCase();
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            setTileSettings((prev) => ({
                              ...prev,
                              groutColor: color,
                            }))
                          }
                          title={color}
                          style={{
                            height: "34px",
                            borderRadius: "6px",
                            background: color,
                            border: active
                              ? "2px solid #000F45"
                              : "1px solid #d1d5db",
                            cursor: "pointer",
                          }}
                        />
                      );
                    })}
                  </div>
                </>
              )}

              {sideTab === "product" && (
                <>
                  <div
                    style={{
                      borderBottom: isDark ? "1px solid #1e293b" : "1px solid #e5e7eb",
                      paddingBottom: "8px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "18px",
                        fontWeight: 700,
                        color: isDark ? "#f8fafc" : "#374151",
                      }}
                    >
                      Wall Tiles
                    </div>
                    {selectedDesigns[0] ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "70px 1fr",
                          gap: "10px",
                          marginTop: "8px",
                        }}
                      >
                        <img
                          src={selectedDesigns[0].image}
                          alt={selectedDesigns[0].name}
                          style={{
                            width: "70px",
                            height: "70px",
                            borderRadius: "8px",
                            objectFit: "cover",
                          }}
                        />
                        <div>
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 700,
                              color: isDark ? "#f8fafc" : "#4b5563",
                            }}
                          >
                            {selectedDesigns[0].name}
                          </div>
                          <div style={{ fontSize: "13px", color: isDark ? "#94a3b8" : "#6b7280" }}>
                            {selectedDesigns[0].sizeLabel || "600 x 1200 MM"}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          marginTop: "8px",
                          fontSize: "12px",
                          color: isDark ? "#94a3b8" : "#9ca3af",
                        }}
                      >
                        No wall tile selected.
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      borderBottom: isDark ? "1px solid #1e293b" : "1px solid #e5e7eb",
                      paddingBottom: "8px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "18px",
                        fontWeight: 700,
                        color: isDark ? "#f8fafc" : "#374151",
                      }}
                    >
                      Floor Tiles
                    </div>
                    {selectedDesigns[1] ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "70px 1fr",
                          gap: "10px",
                          marginTop: "8px",
                        }}
                      >
                        <img
                          src={selectedDesigns[1].image}
                          alt={selectedDesigns[1].name}
                          style={{
                            width: "70px",
                            height: "70px",
                            borderRadius: "8px",
                            objectFit: "cover",
                          }}
                        />
                        <div>
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 700,
                              color: isDark ? "#f8fafc" : "#4b5563",
                            }}
                          >
                            {selectedDesigns[1].name}
                          </div>
                          <div style={{ fontSize: "13px", color: isDark ? "#94a3b8" : "#6b7280" }}>
                            {selectedDesigns[1].sizeLabel || "600 x 1200 MM"}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          marginTop: "8px",
                          fontSize: "12px",
                          color: isDark ? "#94a3b8" : "#9ca3af",
                        }}
                      >
                        No floor tile selected.
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      paddingTop: "4px",
                      fontSize: "12px",
                      color: "#6b7280",
                    }}
                  >
                    Active Surfaces:{" "}
                    {selectedSurfaceIds.length
                      ? selectedSurfaceIds.join(", ")
                      : "None"}
                    <br />
                    Available: {surfaceSummary.wall ? "Wall " : ""}
                    {surfaceSummary.floor ? "Floor" : ""}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <DesignModal
        open={designModalOpen}
        meshType={selectedSurfaceType}
        onClose={() => setDesignModalOpen(false)}
        onApply={handleApplyDesign}
        persistedDesigns={selectedDesigns}
        persistedSettings={tileSettings}
      />

      {/* User Upload Popup */}
      {uploadPopupOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setUploadPopupOpen(false)}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "16px",
              padding: "24px",
              width: "400px",
              maxWidth: "90vw",
              maxHeight: "90vh",
              overflowY: "auto",
              position: "relative",
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setUploadPopupOpen(false)}
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: "#64748b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={20} />
            </button>
            <h3
              style={{
                margin: "0 0 16px",
                fontSize: "18px",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              Upload your tile
            </h3>

            <div style={{ display: "grid", gap: "12px", marginBottom: "16px" }}>
              <div>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: "#64748b",
                    marginBottom: "4px",
                    textTransform: "uppercase",
                  }}
                >
                  Tile Name
                </div>
                <input
                  type="text"
                  placeholder="Enter tile name..."
                  value={uploadTileName}
                  onChange={(e) => setUploadTileName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    fontSize: "13px",
                    outline: "none",
                  }}
                />
              </div>

              <div>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: "#64748b",
                    marginBottom: "4px",
                    textTransform: "uppercase",
                  }}
                >
                  Surface Type
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  {["wall", "floor", "both"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setUploadTileSurfaceType(t)}
                      style={{
                        flex: 1,
                        padding: "6px",
                        borderRadius: "6px",
                        border: "1px solid #e2e8f0",
                        background:
                          uploadTileSurfaceType === t ? "#0f172a" : "#fff",
                        color: uploadTileSurfaceType === t ? "#fff" : "#64748b",
                        fontSize: "11px",
                        fontWeight: 700,
                        textTransform: "capitalize",
                        cursor: "pointer",
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: "#64748b",
                    marginBottom: "4px",
                    textTransform: "uppercase",
                  }}
                >
                  Tile Size
                </div>
                <select
                  value={uploadTileSizeKey}
                  onChange={(e) => setUploadTileSizeKey(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    fontSize: "13px",
                    outline: "none",
                    background: "#fff",
                    cursor: "pointer",
                  }}
                >
                  {UPLOAD_TILE_SIZE_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 800,
                    color: "#64748b",
                    marginBottom: "4px",
                    textTransform: "uppercase",
                  }}
                >
                  File Selection
                </div>
                <div
                  style={{
                    border: "2px dashed #e2e8f0",
                    borderRadius: "12px",
                    padding: "20px 16px",
                    textAlign: "center",
                    background: "#f8fafc",
                    cursor: "pointer",
                    position: "relative",
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setUploadTileFile(e.target.files[0])}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      opacity: 0,
                      cursor: "pointer",
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        width: "40px",
                        height: "40px",
                        background: "#fff",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                      }}
                    >
                      <Upload size={18} color="#0f172a" />
                    </div>
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      {uploadTileFile
                        ? uploadTileFile.name
                        : "Click to select image"}
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748b" }}>
                      PNG, JPG or WebP supported
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={async () => {
                await handleUploadTile();
                if (!uploadingTile) setUploadPopupOpen(false);
              }}
              disabled={uploadingTile || !uploadTileFile}
              style={{
                width: "100%",
                padding: "12px",
                background:
                  uploadingTile || !uploadTileFile ? "#cbd5e1" : "#0f172a",
                color: "#fff",
                borderRadius: "12px",
                fontSize: "14px",
                fontWeight: 800,
                border: "none",
                cursor:
                  uploadingTile || !uploadTileFile ? "not-allowed" : "pointer",
                transition: "all 0.2s",
              }}
            >
              {uploadingTile ? "Uploading..." : "Confirm Upload"}
            </button>

            <div
              style={{
                marginTop: "16px",
                fontSize: "11px",
                color: "#94a3b8",
                textAlign: "center",
              }}
            >
              Uploaded tiles will appear in &quot;My Tiles&quot; section.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomCanvasViewCommercial;
