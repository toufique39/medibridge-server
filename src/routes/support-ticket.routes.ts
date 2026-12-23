import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  createSupportTicketHandler,
} from "../controllers/support-ticket.controller.js";

const router = Router();

const supportTicketLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many submissions. Please try again later.",
  },
});

router.post(
  "/",
  supportTicketLimiter,
  createSupportTicketHandler,
);

export default router;