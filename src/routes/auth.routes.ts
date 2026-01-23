import { Router } from "express";
import { signup, login, getProfile, updateProfile, deleteProfile, getAllUsers, getUserById } from "../controllers/auth.controller";
import User from "../models/User";
import { renewSubscription } from "../controllers/auth.controller";
import { checkSubscription } from "../middleware/checkSubscription";

const router = Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", async (_req, res) => {
   const token = _req.headers.authorization?.split(" ")[1];
   await User.updateOne({ token: token }, { $unset: { token: "" } }).exec();
  // For JWT, logout can be handled on the client side by deleting the token.
  res.json({ message: "Logged out successfully" });
});
router.get("/getprofile", getProfile);
router.put("/updateprofile", updateProfile);
router.delete("/deleteprofile", deleteProfile);
router.get("/getall", getAllUsers);
router.get("/getuserbyid/:id", getUserById);
router.post("/renew", checkSubscription, renewSubscription);



export default router;
