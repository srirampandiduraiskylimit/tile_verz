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
  createUserAsAdmin,
  getCreatableRoles,
  listUsers,
  updateUserStatus,
  updateUser,
  resetUserPassword,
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
// UI helper: what roles can I create?
router.get("/creatable-roles", authenticate, requireAdmin, getCreatableRoles);
// Create user: admin allowed but only role=user
router.post("/users/by-admin", authenticate, requireAdmin, createUserAsAdmin);
// Create: admin + superAdmin (admin is forced to create role=user in controller)
router.post("/users", authenticate, requireAdmin, createUser);
// Update status: admin can activate/deactivate users; superAdmin can activate/deactivate admin+users
router.patch("/users/:id/status", authenticate, requireAdmin, updateUserStatus);
// Edit user (superAdmin only): name/email/password (and optional role)
router.patch("/users/:id", authenticate, requireSuperAdmin, updateUser);
// Delete user: admin can delete role=user; superAdmin can delete admin+user
router.delete("/users/:id", authenticate, requireAdmin, deleteUser);
// Reset password: superAdmin only
router.post("/users/:id/reset-password", authenticate, requireSuperAdmin, resetUserPassword);

// Legacy
router.get("/getprofile", authenticate, getProfile);
router.put("/updateprofile", authenticate, updateProfile);
router.delete("/deleteprofile", authenticate, deleteProfile);
router.get("/getall", authenticate, getAllUsers);
router.get("/getuserbyid/:id", authenticate, getUserById);
router.post("/renew", authenticate, checkSubscription, renewSubscription);

export default router;
