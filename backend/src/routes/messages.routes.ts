// backend/src/routes/messages.routes.ts
import { Router } from "express";
import { ah } from "../utils/asyncHandler";
import { authenticate } from "../middlewares/auth.middleware";
import {
  getInbox,
  getSent,
  sendMessage,
  markAsRead,
  searchUsers,
} from "../controllers/messages.controller";

const router = Router();

router.get("/inbox", authenticate, ah(getInbox));
router.get("/sent", authenticate, ah(getSent));

// user search for compose suggestions
router.get("/users/search", authenticate, ah(searchUsers));

router.post("/", authenticate, ah(sendMessage));
router.patch("/:id/read", authenticate, ah(markAsRead));

export default router;
