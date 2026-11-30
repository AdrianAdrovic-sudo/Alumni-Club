import { Router } from "express";
import { authenticate, requireAdmin } from "../middlewares/auth.middleware";
import {
  getAdminInquiries,
  markAdminInquiryRead,
  deleteAdminInquiry,
} from "../controllers/contact.controller";

const router = Router();

router.get("/", authenticate, requireAdmin, getAdminInquiries);
router.patch("/:id/read", authenticate, requireAdmin, markAdminInquiryRead);
router.delete("/:id", authenticate, requireAdmin, deleteAdminInquiry);

export default router;
