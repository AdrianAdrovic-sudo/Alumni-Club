// src/routes/users.routes.ts
import { Router } from "express";
import { ah } from "../utils/asyncHandler";
import { authenticate } from "../middlewares/auth.middleware";
import {
  searchUsers,
  getMyProfile,
  updateMyProfile,
  uploadAvatarHandler,
  uploadCvHandler,
  changePassword,
} from "../controllers/users.controller";
import { uploadAvatar, uploadCv } from "../middlewares/upload.middleware";

const router = Router();

router.get("/search", authenticate, ah(searchUsers));

router.get("/me", authenticate, ah(getMyProfile));

router.put("/me", authenticate, ah(updateMyProfile));

router.post("/me/avatar", authenticate, uploadAvatar, ah(uploadAvatarHandler));

router.post("/me/cv", authenticate, uploadCv, ah(uploadCvHandler));

router.post("/me/change-password", authenticate, ah(changePassword));

export default router;
