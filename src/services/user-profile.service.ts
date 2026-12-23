import { ObjectId } from "mongodb";

import {
  userProfilesCollection,
} from "../config/collections.js";

import type {
  UserProfileDocument,
} from "../types/database.types.js";

export async function getUserProfile(userId: string) {
  const profile = await userProfilesCollection.findOne({
    userId,
  });

  return {
    phone: profile?.phone ?? "",
    bio: profile?.bio ?? "",
  };
}

export async function updateUserProfile(
  userId: string,
  input: {
    phone: string;
    bio: string;
  },
) {
  const now = new Date();

  await userProfilesCollection.updateOne(
    { userId },
    {
      $set: {
        phone: input.phone,
        bio: input.bio,
        updatedAt: now,
      },
      $setOnInsert: {
        _id: new ObjectId(),
        userId,
        createdAt: now,
      },
    },
    { upsert: true },
  );

  const updatedProfile = await userProfilesCollection.findOne({
    userId,
  });

  return {
    phone: updatedProfile?.phone ?? "",
    bio: updatedProfile?.bio ?? "",
  };
}