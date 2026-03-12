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

// MongoDB connection – connect before accepting HTTP requests
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/tiles-visualizer";
const ALLOW_NO_DB = process.env.ALLOW_NO_DB === "true";

const connectDB = async (): Promise<boolean> => {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 20000,
      retryWrites: true,
    });
    console.log("Connected to MongoDB");
    return true;
  } catch (error: any) {
    console.error("MongoDB connection error:", error.message);
    console.error("⚠️  For Atlas: add your current IP to the cluster IP whitelist:");
    console.error("   https://www.mongodb.com/docs/atlas/security-whitelist/");
    console.error("   Or use 0.0.0.0/0 for development (not for production).");
    console.error("   Also verify MONGODB_URI in .env and that the cluster is running.");
    if (ALLOW_NO_DB) {
      console.warn("⚠️  ALLOW_NO_DB=true: server starting without DB. API routes will fail until MongoDB is reachable.");
      return false;
    }
    process.exit(1);
  }
};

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
connectDB()
  .then((connected) => {
    if (!connected && !ALLOW_NO_DB) return;
    app.listen(PORT, () => {
      console.log(`✔ Server running on port ${PORT}`);
      if (ALLOW_NO_DB && mongoose.connection.readyState !== 1) {
        // Retry connection in background (e.g. after you whitelist IP in Atlas)
        const retry = () => {
          mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 }).then(
            () => console.log("Connected to MongoDB (retry)."),
            () => setTimeout(retry, 15000)
          );
        };
        setTimeout(retry, 5000);
      }
    });
  })
  .catch(() => {
    if (!ALLOW_NO_DB) process.exit(1);
  });
