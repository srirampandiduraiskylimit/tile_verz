import { Router } from "express";
import { listRoomImages, uploadRoomImage, exportRoomDesign, deleteRoomImage } from "../controllers/rooms.controller";
import { uploadRoom } from "../middleware/uploadRooms";

const router = Router();

router.get("/images", listRoomImages);
router.post("/upload", uploadRoom.single("room"), uploadRoomImage);
router.post("/export", exportRoomDesign);
router.delete("/images", deleteRoomImage);

export default router;
