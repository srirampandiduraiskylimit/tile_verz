import { Router } from "express";
import { getAppSettings, updateAppSettings } from "../controllers/appSettings.controller";
import { authenticate, requireSuperAdmin } from "../middleware/auth";

const router = Router();

// Any authenticated user can read app settings (for tile picker + role features),
// but only superAdmin can update them.
router.get("/", authenticate, getAppSettings);
router.patch("/", authenticate, requireSuperAdmin, updateAppSettings);

export default router;
