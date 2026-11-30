import { Router } from "express";
import { authenticateOptional } from "../middlewares/auth.middleware";
import { getAlumniDirectory, getAlumniProfile } from "../controllers/alumni.controller";

const router = Router();

router.get("/directory", authenticateOptional, getAlumniDirectory);
router.get("/:id", authenticateOptional, getAlumniProfile);

export default router;
