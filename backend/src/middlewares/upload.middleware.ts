// src/middlewares/upload.middleware.ts
import multer from "multer";
import path from "path";
import fs from "fs";

const uploadsRoot = path.join(__dirname, "..", "..", "uploads");

// Ekstenzija se određuje iz MIME tipa, nikad iz imena fajla (sprječava upload .html/.svg)
const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

if (!fs.existsSync(uploadsRoot)) {
  fs.mkdirSync(uploadsRoot, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dest = path.join(uploadsRoot, "avatars");
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const userId = req.user?.id ?? "anon";
    cb(null, `${userId}_${Date.now()}${IMAGE_EXT[file.mimetype] ?? ".jpg"}`);
  },
});

export const uploadAvatar = multer({
  storage: avatarStorage,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!IMAGE_EXT[file.mimetype]) {
      return cb(new Error("Only JPG, PNG or WEBP images are allowed"));
    }
    cb(null, true);
  },
}).single("avatar");

const cvStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dest = path.join(uploadsRoot, "cv");
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const userId = req.user?.id ?? "anon";
    cb(null, `${userId}_${Date.now()}.pdf`);
  },
});

export const uploadCv = multer({
  storage: cvStorage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are allowed for CV"));
    }
    cb(null, true);
  },
}).single("cv");

const thesisStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dest = path.join(uploadsRoot, "theses");
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const userId = req.user?.id ?? "anon";
    cb(null, `${userId}_${Date.now()}.pdf`);
  },
});

export const uploadThesis = multer({
  storage: thesisStorage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Dozvoljeni su samo PDF fajlovi"));
    }
    cb(null, true);
  },
}).single("file");
