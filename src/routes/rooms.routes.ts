import { Router } from "express";
import {
  listRoomImages,
  uploadRoomImage,
  exportRoomDesign,
  deleteRoomImage,
  listRoomCategories,
  listVisualizerTiles,
  getVisualizerTileById,
  uploadVisualizerTile,
  updateVisualizerTile,
  deleteVisualizerTile,
} from "../controllers/rooms.controller";
import { uploadRoom } from "../middleware/uploadRooms";
import { authenticate, requireAdmin } from "../middleware/auth";

const router = Router();

router.get("/images", listRoomImages);
router.get("/categories", listRoomCategories);
router.post("/upload", authenticate, uploadRoom.single("room"), uploadRoomImage);
router.post("/export", exportRoomDesign);
router.delete("/images", authenticate, deleteRoomImage);
router.delete("/images/:id", authenticate, deleteRoomImage);

router.get("/tiles", authenticate, listVisualizerTiles);
router.get("/tiles/:id", authenticate, getVisualizerTileById);
// Any authenticated user can upload their own tiles; backend enforces owner-based permissions.
router.post("/tiles/upload", authenticate, uploadRoom.single("tile"), uploadVisualizerTile);
// Updating tiles is still reserved for admin/superAdmin.
router.patch("/tiles/:id", authenticate, requireAdmin, updateVisualizerTile);
// Delete uses ownerUserId checks (only owner or superAdmin may delete), but still requires auth.
router.delete("/tiles/:id", authenticate, deleteVisualizerTile);

export default router;
