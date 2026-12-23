import { Router } from "express";

import {
  getPublicTestimonialsHandler,
} from "../controllers/public-review.controller.js";

const router = Router();

router.get("/", getPublicTestimonialsHandler);

export default router;