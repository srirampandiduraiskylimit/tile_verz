import multer from "multer";

// Use memory storage so controller can upload to Cloudinary or S3 based on UPLOAD_SERVICE
const storage = multer.memoryStorage();

// 50 MB max for room images and tile assets (was 15 MB; increase if needed)
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export const uploadRoom = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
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
