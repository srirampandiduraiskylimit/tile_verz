import { Router } from "express";
import { submitContact, listContacts } from "../controllers/contact.controller";
import { contactRateLimiter } from "../middleware/rateLimit";
import { authenticate, requireAdmin, optionalAuthenticate } from "../middleware/auth";

const router = Router();

// Public: rate limit - do not allow exceeding 5 submissions per 15 min per IP
router.post("/", contactRateLimiter, optionalAuthenticate, submitContact);

// Public: allow GET for basic availability (avoid "Admin access required" on public site)
router.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

// Admin only: list contact form submissions
router.get("/submissions", authenticate, requireAdmin, listContacts);

export default router;
