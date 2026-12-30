import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";

import { supportTicketsCollection } from "../config/collections.js";
import { supportTicketSchema } from "../validators/support-ticket.validator.js";

export const createSupportTicketHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const parsed = supportTicketSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Please check the form fields and try again.",
      });
    }

    const {
      name,
      email,
      subject,
      message,
      website,
    } = parsed.data;

    // Silently accept honeypot submissions without storing them.
    if (website.trim().length > 0) {
      return res.status(201).json({
        success: true,
        message: "Your support request has been received.",
      });
    }

    const now = new Date();

    const ticket = {
      _id: new ObjectId(),
      name,
      email: email.toLowerCase(),
      subject,
      message,
      status: "open" as const,
      priority: "normal" as const,
      source: "contact_page" as const,
      createdAt: now,
      updatedAt: now,
    };

    await supportTicketsCollection.insertOne(ticket);

    return res.status(201).json({
      success: true,
      message: "Your support request has been submitted successfully.",
    });
  } catch (error) {
    next(error);
  }
};