import multer from "multer";
import multerS3 from "multer-s3";
import { Request } from "express";
import { s3 } from "../utils/s3";

if (!process.env.AWS_S3_BUCKET_NAME) {
  console.error("ENV:", process.env);
  throw new Error("AWS_S3_BUCKET_NAME is missing in .env");
}

export const upload = multer({
  storage: multerS3({
    s3, // ✅ now S3Client
    bucket: process.env.AWS_S3_BUCKET_NAME!,
    contentType: multerS3.AUTO_CONTENT_TYPE,
    key: (req: Request, file, cb) => {
      const folder = req.body.folder || "tiles";
      cb(null, `${folder}/${Date.now()}-${file.originalname}`);
    }
  })
});

export const uploadApplied = multer({
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "image/png",
      "image/jpeg",
      "application/pdf"
    ];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error("Invalid file format"));
    }
    cb(null, true);
  },
  storage: multerS3({
    s3,
    bucket: process.env.AWS_S3_BUCKET_NAME!,
    contentType: multerS3.AUTO_CONTENT_TYPE,
    key: (_req, file, cb) => {
      const ext = file.originalname.split(".").pop();
      cb(null, `applied/${Date.now()}-${file.fieldname}.${ext}`);
    }
  })
});
