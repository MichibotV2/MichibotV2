import { Client } from "discord.js";
import { Router } from "express";
import { getGuildLeaderboard } from "../../db";
import { LeaderboardEntryDto } from "../types";

/** The API returns at most this many entries. */
const MAX_ENTRIES = 50;

/** GET /leaderboard?guildId=<id>: the top Michis among a guild's members. */
export const leaderboardRouter = (client: Client) => {
  const router = Router();

  router.get("/", async (req, res) => {
    const guildId = req.query.guildId;
    if (typeof guildId !== "string" || !guildId) {
      res.status(400).json({ error: "guildId is required" });
      return;
    }

    const guild = client.guilds.cache.get(guildId);
    if (!guild) {
      res.status(404).json({ error: "Guild not found" });
      return;
    }

    try {
      const ranked = await getGuildLeaderboard(guild);
      const entries: LeaderboardEntryDto[] = ranked.slice(0, MAX_ENTRIES);
      res.json(entries);
    } catch (err) {
      console.error("Error building leaderboard:", err);
      res.status(500).json({ error: "Error building leaderboard" });
    }
  });

  return router;
};
