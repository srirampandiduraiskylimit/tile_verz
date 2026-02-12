import { Router } from "express";
import { getAppSettings, updateAppSettings } from "../controllers/appSettings.controller";
import { authenticate, requireSuperAdmin } from "../middleware/auth";

const router = Router();

// Only superAdmin can read/update storage setting (AWS vs Cloudinary). Hidden from admin/user.
router.get("/", authenticate, requireSuperAdmin, getAppSettings);
router.patch("/", authenticate, requireSuperAdmin, updateAppSettings);

export default router;
