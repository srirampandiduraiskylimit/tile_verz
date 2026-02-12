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
import { authenticate, requireSuperAdmin } from "../middleware/auth";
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

// Super Admin only: user management
router.post("/users", authenticate, requireSuperAdmin, createUser);
router.get("/users", authenticate, requireSuperAdmin, listUsers);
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
