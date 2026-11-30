import multer from "multer";
import path from "path";
import fs from "fs";

const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const uploadDir = path.join(process.cwd(), "uploads", "posts");

// Ensure uploads/posts exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeExt = IMAGE_EXT[file.mimetype] ?? ".jpg";
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `post-${unique}${safeExt}`);
  },
});

function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  // Accept common image mime types
  if (IMAGE_EXT[file.mimetype]) return cb(null, true);
  cb(new Error("Only JPG, PNG or WEBP uploads are allowed."));
}

export const postsImageUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});
