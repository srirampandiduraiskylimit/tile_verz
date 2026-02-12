import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../src/models/User";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/tiles-visualizer";
const SEED_PASSWORD = "1234567890";

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB");

  const hash = await bcrypt.hash(SEED_PASSWORD, 10);

  const adminEmail = "admin@example.com";
  const userEmail = "user@example.com";

  const existingAdmin = await User.findOne({ email: adminEmail });
  const existingUser = await User.findOne({ email: userEmail });

  if (!existingAdmin) {
    await User.create({
      name: "Admin",
      email: adminEmail,
      password: hash,
      role: "superAdmin",
      isActive: true,
    });
    console.log("Created admin:", adminEmail);
  } else {
    console.log("Admin already exists:", adminEmail);
  }

  if (!existingUser) {
    await User.create({
      name: "User",
      email: userEmail,
      password: hash,
      role: "user",
      isActive: true,
    });
    console.log("Created user:", userEmail);
  } else {
    console.log("User already exists:", userEmail);
  }

  console.log("Seed done. Password for both: " + SEED_PASSWORD);
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
