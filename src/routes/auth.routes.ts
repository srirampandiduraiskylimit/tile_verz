import { Router } from "express";
import {
  signup,
  login,
  getProfile,
  updateProfile,
  deleteProfile,
  getAllUsers,
  getUserById,
  createUser,
  listUsers,
  updateUserStatus,
  deleteUser,
  renewSubscription
} from "../controllers/auth.controller";
import User from "../models/User";
import { checkSubscription } from "../middleware/checkSubscription";
import { authenticate, requireAdmin, requireSuperAdmin } from "../middleware/auth";
import { authRateLimiter } from "../middleware/rateLimit";

const router = Router();

router.post("/signup", authRateLimiter, signup);
router.post("/login", authRateLimiter, login);
router.post("/logout", async (_req, res) => {
  res.json({ message: "Logged out successfully" });
});

// Protected
router.get("/profile", authenticate, getProfile);
router.put("/profile", authenticate, updateProfile);
router.delete("/profile", authenticate, deleteProfile);

// List users: admin and superAdmin can list (admin + user only; superAdmins excluded from list)
router.get("/users", authenticate, requireAdmin, listUsers);
// Create, update status, delete: superAdmin only
router.post("/users", authenticate, requireSuperAdmin, createUser);
router.patch("/users/:id/status", authenticate, requireSuperAdmin, updateUserStatus);
router.delete("/users/:id", authenticate, requireSuperAdmin, deleteUser);

// Legacy
router.get("/getprofile", authenticate, getProfile);
router.put("/updateprofile", authenticate, updateProfile);
router.delete("/deleteprofile", authenticate, deleteProfile);
router.get("/getall", authenticate, getAllUsers);
router.get("/getuserbyid/:id", authenticate, getUserById);
router.post("/renew", authenticate, checkSubscription, renewSubscription);

export default router;
