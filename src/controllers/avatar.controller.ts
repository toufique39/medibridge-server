import type { RequestHandler } from "express";
import { fileTypeFromBuffer } from "file-type";

import { env } from "../config/env.js";

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const uploadAvatarHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const file = (req as typeof req & {
      file?: { buffer: Buffer };
    }).file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image to upload.",
      });
    }

    if (!env.IMGBB_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "Avatar upload is not configured.",
      });
    }

    // Check the real file signature, not only its browser MIME type.
    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (
      !detectedType ||
      !ALLOWED_IMAGE_TYPES.includes(detectedType.mime)
    ) {
      return res.status(415).json({
        success: false,
        message: "Only JPEG, PNG, and WebP images are allowed.",
      });
    }

    const uploadForm = new FormData();

    const imageBlob = new Blob(
      [new Uint8Array(file.buffer)],
      { type: detectedType.mime },
    );

    uploadForm.append(
      "image",
      imageBlob,
      `medibridge-avatar.${detectedType.ext}`,
    );

    const uploadUrl = new URL("https://api.imgbb.com/1/upload");
    uploadUrl.searchParams.set("key", env.IMGBB_API_KEY);

    const response = await fetch(uploadUrl, {
      method: "POST",
      body: uploadForm,
    });

    const result = await response.json().catch(() => null);

    if (
      !response.ok ||
      !result?.success ||
      typeof result?.data?.url !== "string"
    ) {
      return res.status(502).json({
        success: false,
        message: "Image hosting service could not process the upload.",
      });
    }

    const imageUrl = result.data.url;

    if (!imageUrl.startsWith("https://")) {
      return res.status(502).json({
        success: false,
        message: "Invalid image hosting response.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Avatar uploaded successfully.",
      data: {
        imageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};