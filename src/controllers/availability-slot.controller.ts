import type { RequestHandler } from "express";

import {
  availabilitySlotSchema,
} from "../validators/availability-slot.validator.js";

import {
  createAvailabilitySlot,
  getOperatorAvailabilitySlots,
  updateAvailabilitySlot,
  deleteAvailabilitySlot,
  getOperatorAffiliatedClinics,
} from "../services/availability-slot.service.js";

function getOperatorIdentity(res: Parameters<RequestHandler>[1]) {
  const user = res.locals.authUser;

  if (!user?.id) {
    return null;
  }

  return {
    id: user.id,
    name: user.name ?? "",
    email: user.email ?? "",
  };
}

function sendSlotError(
  res: Parameters<RequestHandler>[1],
  reason: string,
) {
  switch (reason) {
    case "not_found":
      return res.status(404).json({
        success: false,
        message: "Availability slot not found.",
      });

    case "already_booked":
      return res.status(409).json({
        success: false,
        message: "This slot is already booked or reserved.",
      });

    case "overlap":
      return res.status(409).json({
        success: false,
        message: "This time overlaps with another slot or appointment.",
      });

    case "invalid_clinic":
      return res.status(400).json({
        success: false,
        message: "Selected clinic is not an active clinic affiliated with your profile.",
      });

    case "profile_not_found":
      return res.status(403).json({
        success: false,
        message: "An approved doctor profile is required.",
      });

    case "invalid_time":
      return res.status(400).json({
        success: false,
        message: "Please provide a valid future date and time range.",
      });

    default:
      return res.status(400).json({
        success: false,
        message: "Unable to process this slot request.",
      });
  }
}

export const getMyAvailabilitySlotsHandler: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const operator = getOperatorIdentity(res);

    if (!operator) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const slots = await getOperatorAvailabilitySlots(operator.id);

    return res.status(200).json({
      success: true,
      data: slots,
    });
  } catch (error) {
    next(error);
  }
};

export const createAvailabilitySlotHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const operator = getOperatorIdentity(res);

    if (!operator) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = availabilitySlotSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Please check the slot information.",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const result = await createAvailabilitySlot(
      operator,
      parsed.data,
    );

    if (!result.success) {
      return sendSlotError(res, result.reason);
    }

    return res.status(201).json({
      success: true,
      message: "Availability slot created successfully.",
      data: {
        id: result.slotId,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAvailabilitySlotHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const operator = getOperatorIdentity(res);

    if (!operator) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = availabilitySlotSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Please check the slot information.",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const slotId = Array.isArray(req.params.slotId)
      ? req.params.slotId[0]
      : req.params.slotId;

    const result = await updateAvailabilitySlot(
      operator,
      slotId,
      parsed.data,
    );

    if (!result.success) {
      return sendSlotError(res, result.reason);
    }

    return res.status(200).json({
      success: true,
      message: "Availability slot updated successfully.",
      data: {
        id: result.slotId,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAvailabilitySlotHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const operator = getOperatorIdentity(res);

    if (!operator) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const slotId = Array.isArray(req.params.slotId)
      ? req.params.slotId[0]
      : req.params.slotId;

    const result = await deleteAvailabilitySlot(
      operator,
      slotId,
    );

    if (!result.success) {
      return sendSlotError(res, result.reason);
    }

    return res.status(200).json({
      success: true,
      message: "Availability slot removed successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const getMyAffiliatedClinicsHandler: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const operator = getOperatorIdentity(res);

    if (!operator) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const clinics = await getOperatorAffiliatedClinics(operator.id);

    return res.status(200).json({
      success: true,
      data: clinics,
    });
  } catch (error) {
    next(error);
  }
};