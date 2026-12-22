import { Router } from "express";
import { getPublicPlatformStats } from "../../controllers/public-stats.controller.js";

const router = Router();

router.get("/", getPublicPlatformStats);

export default router;