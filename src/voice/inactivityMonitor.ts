import { VoiceConnection, VoiceConnectionStatus } from "@discordjs/voice";
import { VoiceBasedChannel } from "discord.js";
import { config } from "../config";
import { playSound } from "./player";

type Activity = { lastActivity: number; speaking: boolean };

// One monitor per guild (the bot has at most one voice connection per guild)
const monitors = new Map<string, () => void>();

/**
 * Watches who is speaking in a channel and meows at users who stay silent
 * for longer than `config.inactivity.timeoutMs`.
 * Starting a new monitor in the same guild replaces the old one; the monitor
 * stops by itself when the voice connection is destroyed.
 */
export const startInactivityMonitor = (
  connection: VoiceConnection,
  channel: VoiceBasedChannel,
) => {
  const guildId = channel.guild.id;
  stopInactivityMonitor(guildId);

  const activity = new Map<string, Activity>();
  const { speaking } = connection.receiver;

  const onStart = (userId: string) =>
    activity.set(userId, { lastActivity: Date.now(), speaking: true });
  const onEnd = (userId: string) =>
    activity.set(userId, { lastActivity: Date.now(), speaking: false });

  speaking.on("start", onStart);
  speaking.on("end", onEnd);

  const interval = setInterval(() => {
    const now = Date.now();
    for (const [userId, entry] of activity) {
      const member = channel.members.get(userId);
      if (!member) {
        activity.delete(userId); // user left the channel
        continue;
      }
      if (
        !entry.speaking &&
        now - entry.lastActivity > config.inactivity.timeoutMs
      ) {
        console.log(`${member.user.tag} has been quiet for too long`);
        playSound(connection, config.sounds.inactivity);
        activity.set(userId, { ...entry, lastActivity: now });
      }
    }
  }, config.inactivity.checkIntervalMs);

  const stop = () => {
    clearInterval(interval);
    speaking.off("start", onStart);
    speaking.off("end", onEnd);
    connection.off(VoiceConnectionStatus.Destroyed, stop);
    if (monitors.get(guildId) === stop) monitors.delete(guildId);
  };

  connection.on(VoiceConnectionStatus.Destroyed, stop);
  monitors.set(guildId, stop);
};

/** Stops the inactivity monitor of a guild, if one is running. */
export const stopInactivityMonitor = (guildId: string) =>
  monitors.get(guildId)?.();

/** True if a `/join` inactivity monitor is running in this guild. */
export const hasInactivityMonitor = (guildId: string) => monitors.has(guildId);
