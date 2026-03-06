import { Router } from "express";
import {
  listRoomImages,
  uploadRoomImage,
  exportRoomDesign,
  deleteRoomImage,
  listRoomCategories,
  listVisualizerTiles,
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

router.get("/tiles", listVisualizerTiles);
router.post("/tiles/upload", authenticate, requireAdmin, uploadRoom.single("tile"), uploadVisualizerTile);
router.patch("/tiles/:id", authenticate, requireAdmin, updateVisualizerTile);
router.delete("/tiles/:id", authenticate, requireAdmin, deleteVisualizerTile);

export default router;
