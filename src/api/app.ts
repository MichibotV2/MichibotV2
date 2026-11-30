import { Client } from "discord.js";
import express from "express";
import swaggerUi from "swagger-ui-express";
import { openApiSpec } from "./openapi";
import { requireApiKey } from "./middleware/requireApiKey";
import { requireReady } from "./middleware/requireReady";
import { guildsRouter } from "./routes/guilds";
import { leaderboardRouter } from "./routes/leaderboard";
import { playRouter } from "./routes/play";
import { soundsRouter } from "./routes/sounds";

// Discord objects contain BigInts, which JSON.stringify can't handle by default
declare global {
  interface BigInt {
    toJSON(): string;
  }
}
BigInt.prototype.toJSON = function () {
  return this.toString();
};

interface AppOptions {
  /** Shared secret required on every route except /health */
  apiSecret: string;
}

/**
 * Builds the Express app without starting it, so tests can use it directly.
 *
 * This API is called server-to-server by the dashboard (never by browsers),
 * so there is no CORS. Every route except /health needs the shared secret.
 */
export const createApp = (client: Client, { apiSecret }: AppOptions) => {
  const app = express();

  app.use(express.json());

  // Public: for uptime checks and hosting platforms
  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      discord: client.isReady() ? "ready" : "starting",
    });
  });

  app.use(requireApiKey(apiSecret));

  // Swagger UI: behind the API key like everything else (served from local files)
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use("/audios", soundsRouter());
  app.use("/guilds", requireReady(client), guildsRouter(client));
  app.use("/leaderboard", requireReady(client), leaderboardRouter(client));
  app.use("/play", requireReady(client), playRouter(client));

  return app;
};
