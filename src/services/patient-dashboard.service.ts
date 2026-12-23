import {
  appointmentsCollection,
  paymentsCollection,
} from "../config/collections.js";

import {
  getPatientAppointments,
} from "./patient-appointment.service.js";

interface PaidPaymentSummary {
  currency: string;
  totalPaidMinor: number;
  paidTransactions: number;
}

export async function getPatientDashboardSummary(
  patientUserId: string,
) {
  const now = new Date();

  const upcomingFilter = {
    patientUserId,
    status: {
      $in: ["pending", "confirmed", "in_progress"] as const,
    },
    endAt: { $gte: now },
  };

  const [
    totalAppointments,
    upcomingAppointmentsCount,
    completedConsultations,
    cancelledAppointments,
    paymentTotals,
    upcomingAppointments,
  ] = await Promise.all([
    appointmentsCollection.countDocuments({
      patientUserId,
    }),

    appointmentsCollection.countDocuments(upcomingFilter),

    appointmentsCollection.countDocuments({
      patientUserId,
      status: "completed",
    }),

    appointmentsCollection.countDocuments({
      patientUserId,
      status: "cancelled",
    }),

    paymentsCollection
      .aggregate<PaidPaymentSummary>([
        {
          $match: {
            patientUserId,
            status: "paid",
          },
        },
        {
          $group: {
            _id: "$currency",
            totalPaidMinor: {
              $sum: "$amountMinor",
            },
            paidTransactions: {
              $sum: 1,
            },
          },
        },
        {
          $project: {
            _id: 0,
            currency: "$_id",
            totalPaidMinor: 1,
            paidTransactions: 1,
          },
        },
        {
          $sort: {
            currency: 1,
          },
        },
      ])
      .toArray(),

    getPatientAppointments(
      patientUserId,
      "upcoming",
      {
        page: 1,
        limit: 3,
      },
    ),
  ]);

  return {
    appointmentStats: {
      total: totalAppointments,
      upcoming: upcomingAppointmentsCount,
      completed: completedConsultations,
      cancelled: cancelledAppointments,
    },

    paymentStats: {
      totals: paymentTotals,
      totalTransactions: paymentTotals.reduce(
        (sum, item) => sum + item.paidTransactions,
        0,
      ),
    },

    upcomingAppointments: upcomingAppointments.items,
  };
}