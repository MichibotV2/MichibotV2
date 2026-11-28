import { joinVoiceChannel, VoiceConnection } from "@discordjs/voice";
import { VoiceBasedChannel } from "discord.js";

/**
 * Connects the bot to a voice channel.
 * Discord allows one voice connection per guild, so calling this for another
 * channel in the same guild moves the bot instead of opening a second connection.
 */
export const connectToChannel = (channel: VoiceBasedChannel): VoiceConnection =>
  joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false, // needed to detect who is speaking
  });
