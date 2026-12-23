import { Router, type RequestHandler } from "express";
import multer from "multer";

import {
  getMyProfileHandler,
  updateMyProfileHandler,
} from "../controllers/user-profile.controller.js";

import {
  uploadAvatarHandler,
} from "../controllers/avatar.controller.js";

// Import the same JWT authentication middleware used by
// your existing protected API routes.
import {
  authenticate,
} from "../middlewares/auth.middleware.js";

import { AppError } from "../utils/app-error.js";

const router = Router();

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const avatarUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new AppError(
          415,
          "Only JPEG, PNG, and WebP images are allowed.",
        ),
      );
    }

    callback(null, true);
  },
});

const uploadAvatar: RequestHandler = (req, res, next) => {
  avatarUpload.single("avatar")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(
          new AppError(
            413,
            "Avatar image must be smaller than 5 MB.",
          ),
        );
        return;
      }

      next(new AppError(400, "Invalid avatar upload."));
      return;
    }

    next(error);
  });
};

router.get("/me", authenticate, getMyProfileHandler);

router.put("/me", authenticate, updateMyProfileHandler);

router.post(
  "/avatar",
  authenticate,
  uploadAvatar,
  uploadAvatarHandler,
);

export default router;