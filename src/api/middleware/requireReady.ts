import { Client } from "discord.js";
import { RequestHandler } from "express";

/** Responds 503 until the Discord client has logged in. */
export const requireReady =
  (client: Client): RequestHandler =>
  (_req, res, next) => {
    if (!client.isReady()) {
      res.status(503).json({ error: "Bot is not ready yet" });
      return;
    }
    next();
  };
