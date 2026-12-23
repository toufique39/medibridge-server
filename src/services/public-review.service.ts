import {
  reviewsCollection,
  appointmentsCollection,
} from "../config/collections.js";

export interface PublicTestimonial {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export async function getPublicTestimonials(): Promise<
  PublicTestimonial[]
> {
  // Only fetch reviews explicitly approved for public display.
  const candidateReviews = await reviewsCollection
    .find(
      {
        isPublished: true,
      },
      {
        projection: {
          _id: 1,
          appointmentId: 1,
          patientUserId: 1,
          rating: 1,
          comment: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ createdAt: -1 })
    .limit(30)
    .toArray();

  if (candidateReviews.length === 0) {
    return [];
  }

  // Verify that the reviewed appointments are completed.
  const appointmentIds = candidateReviews.map(
    (review) => review.appointmentId,
  );

  const completedAppointments = await appointmentsCollection.find(
    {
      _id: { $in: appointmentIds },
      status: "completed",
    },
    {
      projection: {
        _id: 1,
        patientUserId: 1,
      },
    },
  ).toArray();

  // Match both appointment ID and patient ID.
  const validAppointments = new Set(
    completedAppointments.map(
      (appointment) =>
        `${appointment._id.toString()}:${appointment.patientUserId}`,
    ),
  );

  return candidateReviews
    .filter((review) =>
      validAppointments.has(
        `${review.appointmentId.toString()}:${review.patientUserId}`,
      ),
    )
    .filter(
      (review) =>
        Number.isInteger(review.rating) &&
        review.rating >= 1 &&
        review.rating <= 5 &&
        typeof review.comment === "string" &&
        review.comment.trim().length > 0,
    )
    .slice(0, 8)
    .map((review) => ({
      id: review._id.toString(),
      rating: review.rating,
      comment: (review.comment ?? "").trim().slice(0, 500),
      createdAt: review.createdAt.toISOString(),
    }));
}