import { ChannelType, Client } from "discord.js";
import { Router } from "express";
import { GuildDto } from "../types";

/** Routes that list the guilds (and their voice channels) the bot is in. */
export const guildsRouter = (client: Client) => {
  const router = Router();

  /** Raw list of every guild the bot is in (debugging aid). */
  router.get("/", (_req, res) => {
    res.json(client.guilds.cache.map((guild) => guild));
  });

  /**
   * Guilds the bot shares with a Discord user, with only the voice channels
   * that user can see and join. Used by the dashboard.
   */
  router.get("/:userId", async (req, res) => {
    const result: GuildDto[] = [];

    for (const guild of client.guilds.cache.values()) {
      const member = await guild.members
        .fetch(req.params.userId)
        .catch(() => null);
      if (!member) continue; // user is not in this guild

      const voiceChannels = guild.channels.cache
        .filter(
          (channel) =>
            channel.type === ChannelType.GuildVoice &&
            channel.permissionsFor(member).has(["ViewChannel", "Connect"]),
        )
        .map((channel) => ({ id: channel.id, name: channel.name }));

      result.push({ guildId: guild.id, guildName: guild.name, voiceChannels });
    }

    res.json(result);
  });

  return router;
};
