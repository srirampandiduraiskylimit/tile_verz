import { Router } from "express";
import { submitContact, listContacts } from "../controllers/contact.controller";
import { contactRateLimiter } from "../middleware/rateLimit";
import { authenticate, requireSuperAdmin } from "../middleware/auth";

const router = Router();

// Public: rate limit - do not allow exceeding 5 submissions per 15 min per IP
router.post("/", contactRateLimiter, submitContact);

// Admin only: list contact form submissions
router.get("/", authenticate, requireSuperAdmin, listContacts);

export default router;
