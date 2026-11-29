import { ButtonInteraction } from "discord.js";
import { connectToChannel, isKnownSound, playSound } from "../../voice";
import { SOUND_BUTTON_PREFIX } from "../commands/soundboard";
import { getMemberVoiceChannel, reply } from "../interactions";

/**
 * Handles a "sound:<file>" button: joins the clicker's voice channel, plays
 * the sound, then leaves (same behavior as POST /play).
 */
export const handleSoundButton = async (interaction: ButtonInteraction) => {
  // Never trust the customId: it must be an exact file name from assets/
  const sound = interaction.customId.slice(SOUND_BUTTON_PREFIX.length);
  if (!(await isKnownSound(sound))) {
    await reply(interaction, "That sound doesn't exist anymore 😿", true);
    return;
  }

  const channel = getMemberVoiceChannel(interaction);
  if (!channel) {
    await reply(interaction, "Join a voice channel first", true);
    return;
  }

  playSound(connectToChannel(channel), sound, { disconnectAfter: true });
  await reply(interaction, `🐱 Playing ${sound}`, true);
};
