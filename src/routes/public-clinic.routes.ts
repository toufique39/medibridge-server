import { Router } from "express";

import {
  getPublicClinicsHandler,
} from "../controllers/public-clinic.controller.js";

const router = Router();

router.get("/", getPublicClinicsHandler);

export default router;