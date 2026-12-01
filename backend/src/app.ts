import express from "express";
import cors from "cors";
import path from "path";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes";
import alumniRoutes from "./routes/alumni.routes";
import healthRoutes from "./routes/health.routes";
import adminRoutes from "./routes/admin.routes";
import messageRoutes from "./routes/messages.routes";
import userRoutes from "./routes/users.routes";
import postsRoutes from "./routes/posts.routes";
import enrollRoutes from "./routes/enroll.routes";
import eventsRoutes from "./routes/events.routes";
import contactRoutes from "./routes/contact.routes";
import adminInquiriesRoutes from "./routes/admin.inquiries.routes";
import thesesRoutes from "./routes/theses.routes";

import { getMyProfile, updateMyProfile } from "./controllers/users.controller";
import { authenticate } from "./middlewares/auth.middleware";

const app = express();
const uploadsRoot = path.join(__dirname, "..", "uploads");

/**
 * CORS CONFIGURATION
 * Dozvoljene adrese se čitaju iz env varijable ALLOWED_ORIGINS
 * (zapare odvojene zarezom), npr. u .env:
 *   ALLOWED_ORIGINS=http://localhost:5173,https://alumni.fakultet.me
 * Ako varijabla nije postavljena, koriste se default vrijednosti ispod.
 */
const defaultOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
];

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean)
  .concat(defaultOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);

app.options("*", cors());

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "100kb" }));

const limiter = (max: number, windowMin = 15) =>
  rateLimit({ windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
    message: { message: "Previše pokušaja. Pokušajte kasnije." } });

app.use("/api/auth/login", limiter(20));
app.use("/api/auth/reset-check", limiter(5));
app.use("/api/auth/reset-confirm", limiter(10));
app.use("/api/enroll", limiter(5, 60));
app.use("/api/contact", limiter(10, 60));
app.use(/^\/api\/events\/\d+\/rsvp\/guest$/, limiter(10, 60));

app.use("/uploads", express.static(uploadsRoot));

app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/alumni", alumniRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin/inquiries", adminInquiriesRoutes);
app.use("/api/theses", thesesRoutes);

app.use("/api", postsRoutes);
app.use("/api", enrollRoutes);

app.get("/api/profile", authenticate, getMyProfile);
app.put("/api/profile", authenticate, updateMyProfile);

// Globalni error handler (JSON umjesto HTML-a; multer/CORS greške)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Fajl je prevelik" });
  if (err?.name === "MulterError") return res.status(400).json({ message: err.message });
  if (typeof err?.message === "string" && err.message.startsWith("CORS blocked")) {
    return res.status(403).json({ message: err.message });
  }
  if (err?.type === "entity.parse.failed") return res.status(400).json({ message: "Neispravan JSON" });
  if (err?.type === "entity.too.large") return res.status(413).json({ message: "Zahtjev je prevelik" });
  // poruke fileFilter-a (npr. "Only image files are allowed")
  if (err?.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (/^(Only|Dozvoljen|Allowed)/i.test(err?.message || "")) return res.status(400).json({ message: err.message });
  console.error(err);
  return res.status(500).json({ message: "Server error" });
});

export default app;
