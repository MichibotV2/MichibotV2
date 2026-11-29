import { ChannelType, Client } from "discord.js";
import { Router } from "express";
import { connectToChannel, isKnownSound, playSound } from "../../voice";
import { PlayRequest } from "../types";

/** Route that plays a sound in a voice channel on behalf of a Discord user. */
export const playRouter = (client: Client) => {
  const router = Router();

  /**
   * Joins a voice channel, plays one sound from assets/, then leaves.
   * Only for channels the requesting user (`userId`) can see and join.
   */
  router.post("/", async (req, res) => {
    const { userId, channelId, sound } = (req.body ??
      {}) as Partial<PlayRequest>;

    if (!userId) {
      res.status(400).json({ error: "userId is required" });
      return;
    }

    // The sound must be an exact file name from assets/ (blocks paths like "../.env")
    if (!(await isKnownSound(sound))) {
      res.status(400).json({ error: "Unknown sound" });
      return;
    }

    const channel = channelId ? client.channels.cache.get(channelId) : null;
    if (!channel || channel.type !== ChannelType.GuildVoice) {
      res.status(404).json({ error: "Voice channel not found" });
      return;
    }

    // Users may only play sounds in channels they could join themselves
    const member = await channel.guild.members.fetch(userId).catch(() => null);
    if (
      !member ||
      !channel.permissionsFor(member).has(["ViewChannel", "Connect"])
    ) {
      res.status(403).json({ error: "You can't join that voice channel" });
      return;
    }

    playSound(connectToChannel(channel), sound as string, {
      disconnectAfter: true,
    });
    res.json({ channelId, sound });
  });

  return router;
};
