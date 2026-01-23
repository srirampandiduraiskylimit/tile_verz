import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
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

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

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
app.listen(5000, () => {
  console.log("Server running on port 5000");
});
