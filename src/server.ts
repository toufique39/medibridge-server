
import app from "./app.js";
import { createApplicationIndexes } from "./config/database-indexes.js";
import { env } from "./config/env.js";

import {
  connectDatabase,
  closeDatabase,
} from "./config/db.js";

// ========================================
// 1. Server Initialization
// ========================================

async function startServer(): Promise<void> {
  try {
    // Connect to MongoDB Atlas first
    await connectDatabase();
await createApplicationIndexes();

    console.log(
      "MongoDB Atlas connection established."
    );

    // ======================================
    // 2. Start Express Server
    // ======================================

    const PORT = 5000;

    const server = app.listen(PORT, () => {
      console.log("-----------------------------------");
      console.log("       MediBridge Backend");
      console.log("-----------------------------------");
      console.log(
        `Environment: ${env.NODE_ENV}`
      );
      console.log(
        `Server: http://localhost:${PORT}`
      );
      console.log(
        `Health: http://localhost:${PORT}/api/health`
      );
      console.log(
        `Auth: http://localhost:${PORT}/api/health/auth`
      );
      console.log("-----------------------------------");
    });

    // ======================================
    // 3. Server Error Handling
    // ======================================

    server.on("error", (error) => {
      console.error("HTTP Server Error:", error);
      process.exitCode = 1;
    });

    // ======================================
    // 4. Graceful Shutdown
    // ======================================

    let isShuttingDown = false;

    const shutdown = async (signal: string) => {
      if (isShuttingDown) return;

      isShuttingDown = true;

      console.log(
        `\n${signal} received. Shutting down MediBridge...`
      );

      server.close(async (error) => {
        if (error) {
          console.error(
            "HTTP Server shutdown error:",
            error
          );

          process.exitCode = 1;
        }

        try {
          await closeDatabase();

          console.log(
            "MongoDB connection closed successfully."
          );

          console.log(
            "MediBridge server shutdown complete."
          );
        } catch (shutdownError) {
          console.error(
            "Database shutdown error:",
            shutdownError
          );

          process.exitCode = 1;
        }
      });
    };

    // ======================================
    // 5. Process Signals
    // ======================================

    process.once("SIGINT", () => {
      void shutdown("SIGINT");
    });

    process.once("SIGTERM", () => {
      void shutdown("SIGTERM");
    });
  } catch (error) {
    console.error(
      "Failed to start MediBridge server:",
      error
    );

    await closeDatabase().catch((dbError) => {
      console.error(
        "Failed to close MongoDB connection:",
        dbError
      );
    });

    process.exitCode = 1;
  }
}

// ========================================
// 6. Run Server
// ========================================

void startServer();
