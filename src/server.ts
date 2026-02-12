import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes";
import elevationRoutes from "./routes/elevation.routes";
import tabletopRoutes from "./routes/tabletop.routes";
import stepRiserRoutes from "./routes/stepRiser.routes";
import livingRoomRoutes from "./routes/livingRoom.routes";
import bedRoomRoutes from "./routes/bedRoom.routes";
import kitchenRoutes from "./routes/kitchen.routes";
import bathroomRoutes from "./routes/bathroom.routes";
import commercialRoutes from "./routes/commercial.routes";
import tileRoutes from "./routes/tile.routes";
import contactRoutes from "./routes/contact.routes";
import roomsRoutes from "./routes/rooms.routes";
import appSettingsRoutes from "./routes/appSettings.routes";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
// Room images are served from AWS S3 (see GET /api/rooms/images for list + URLs). No local room storage.

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/tiles-visualizer";

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
  })
  .catch((error) => {
    console.error("❌ MongoDB connection error:", error.message);
    console.error("⚠️  Make sure MongoDB is running or check your MONGODB_URI in .env");
  });

// Routes
app.use("/auth", authRoutes);
app.use("/tiles", tileRoutes);
app.use("/elevations", elevationRoutes);
app.use("/tabletops", tabletopRoutes);
app.use("/step-risers", stepRiserRoutes);
app.use("/living-rooms", livingRoomRoutes);
app.use("/bed-rooms", bedRoomRoutes);
app.use("/kitchens", kitchenRoutes);
app.use("/bathrooms", bathroomRoutes);
app.use("/commercial", commercialRoutes);
app.use("/contact", contactRoutes);
app.use("/api/rooms", roomsRoutes);
app.use("/api/app-settings", appSettingsRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    mongodb: mongoose.connection.readyState === 1 ? "connected" : "disconnected" 
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
