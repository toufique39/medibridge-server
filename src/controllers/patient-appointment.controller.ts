import type {
  RequestHandler,
} from "express";

import {
  ObjectId,
} from "mongodb";

import {
  getPatientAppointments,
  type PatientAppointmentFilter,
} from "../services/patient-appointment.service.js";

import {
  appointmentsCollection,
  availabilitySlotsCollection,
} from "../config/collections.js";

const ALLOWED_FILTERS: PatientAppointmentFilter[] = [
  "upcoming",
  "completed",
  "cancelled",
  "all",
];

function parsePositiveInteger(
  value: unknown,
  fallback: number,
  max: number,
): number {
  const parsed = Number(value);

  if (
    !Number.isInteger(parsed) ||
    parsed < 1
  ) {
    return fallback;
  }

  return Math.min(parsed, max);
}

export const getMyAppointmentsHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authUser = res.locals.authUser;

    if (!authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const requestedStatus = req.query.status;

    const status =
      typeof requestedStatus === "string" &&
      ALLOWED_FILTERS.includes(
        requestedStatus as PatientAppointmentFilter,
      )
        ? (requestedStatus as PatientAppointmentFilter)
        : "upcoming";

    const page = parsePositiveInteger(
      req.query.page,
      1,
      100000,
    );

    const limit = parsePositiveInteger(
      req.query.limit,
      10,
      30,
    );

    const result = await getPatientAppointments(
      authUser.id,
      status,
      { page, limit },
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelMyPendingAppointmentHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authUser = res.locals.authUser;

    if (!authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { appointmentId } = req.params;

    if (
      typeof appointmentId !== "string" ||
      !ObjectId.isValid(appointmentId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const now = new Date();

    // Atomic ownership + status + payment check.
    const appointment = await appointmentsCollection.findOneAndUpdate(
      {
        _id: new ObjectId(appointmentId),
        patientUserId: authUser.id,
        status: "pending",
        paymentStatus: { $ne: "paid" },
        startAt: { $gt: now },
      },
      {
        $set: {
          status: "cancelled",
          slotClaimed: false,
          cancelledAt: now,
          cancelledByUserId: authUser.id,
          cancellationReason: "Cancelled by patient",
          updatedAt: now,
        },
        $unset: {
          holdExpiresAt: "",
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message:
          "Appointment not found or it is no longer eligible for cancellation.",
      });
    }

    // Make the released slot bookable again.
    await availabilitySlotsCollection.updateOne(
      {
        _id: appointment.slotId,
      },
      {
        $set: {
          status: "available",
          updatedAt: now,
        },
      },
    );

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
    });
  } catch (error) {
    next(error);
  }
};