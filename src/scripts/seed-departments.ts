
import "dotenv/config";

import { ObjectId } from "mongodb";

import {
  connectDatabase,
  closeDatabase,
} from "../config/db.js";

import { createApplicationIndexes } from "../config/database-indexes.js";

import { departmentsCollection } from "../config/collections.js";

const departments = [
  {
    name: "Cardiology",
    slug: "cardiology",
    description:
      "Medical specialty focused on heart and cardiovascular health.",
    icon: "heart-pulse",
    sortOrder: 1,
  },
  {
    name: "Neurology",
    slug: "neurology",
    description:
      "Medical specialty focused on the brain, spinal cord and nervous system.",
    icon: "brain",
    sortOrder: 2,
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    description:
      "Medical care focused on infants, children and adolescents.",
    icon: "baby",
    sortOrder: 3,
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    description:
      "Medical specialty focused on skin, hair and nail conditions.",
    icon: "scan-face",
    sortOrder: 4,
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    description:
      "Medical specialty focused on bones, joints, muscles and movement.",
    icon: "bone",
    sortOrder: 5,
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    description:
      "General medical assessment, diagnosis and patient care.",
    icon: "stethoscope",
    sortOrder: 6,
  },
];

async function seedDepartments(): Promise<void> {
  try {
    await connectDatabase();

    await createApplicationIndexes();

    const now = new Date();

    const operations = departments.map((department) => ({
      updateOne: {
        filter: {
          slug: department.slug,
        },
        update: {
          $set: {
            ...department,
            isActive: true,
            updatedAt: now,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            createdAt: now,
          },
        },
        upsert: true,
      },
    }));

    const result =
      await departmentsCollection.bulkWrite(operations);

    console.log("-----------------------------------");
    console.log("MediBridge Department Seeding");
    console.log("-----------------------------------");
    console.log(`Seeded: ${departments.length}`);
    console.log(`Inserted: ${result.upsertedCount}`);
    console.log(`Updated: ${result.modifiedCount}`);
    console.log("Department seeding completed.");
    console.log("-----------------------------------");
  } catch (error) {
    console.error("Department seeding failed:", error);
    throw error;
  } finally {
    await closeDatabase();
  }
}

void seedDepartments().catch(() => {
  process.exitCode = 1;
});
