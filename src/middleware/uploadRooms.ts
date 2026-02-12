import multer from "multer";

// Use memory storage so controller can upload to Cloudinary or S3 based on UPLOAD_SERVICE
const storage = multer.memoryStorage();

export const uploadRoom = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/webp", "image/jpeg", "image/jpg", "image/png"];
    const mime = file.mimetype?.toLowerCase();
    if (allowed.includes(mime)) {
      cb(null, true);
    } else {
      cb(new Error("Only .webp, .jpg, .jpeg, .png allowed"));
    }
  },
});
