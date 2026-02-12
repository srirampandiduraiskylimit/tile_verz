import { Router } from "express";
import { submitContact } from "../controllers/contact.controller";
import { contactRateLimiter } from "../middleware/rateLimit";

const router = Router();

// Secure: rate limit - do not allow exceeding 5 submissions per 15 min per IP
router.post("/", contactRateLimiter, submitContact);

export default router;
