
import { MongoClient } from "mongodb";
import { env } from "./env.js";

export const mongoClient = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 10_000,
});

export const db = mongoClient.db(env.MONGODB_DB_NAME);

let connectionPromise: Promise<MongoClient> | null = null;

export async function connectDatabase(): Promise<MongoClient> {
  if (!connectionPromise) {
    connectionPromise = mongoClient
      .connect()
      .then(async (client) => {
        await db.command({ ping: 1 });

        console.log("MongoDB Atlas connected successfully!");

        return client;
      })
      .catch((error: unknown) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

export async function closeDatabase(): Promise<void> {
  await mongoClient.close();
  connectionPromise = null;
}
