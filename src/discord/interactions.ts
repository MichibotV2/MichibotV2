import {
  GuildMember,
  MessageFlags,
  RepliableInteraction,
  VoiceBasedChannel,
} from "discord.js";

/** The voice channel the user who triggered the interaction (command or button) is in, if any. */
export const getMemberVoiceChannel = (
  interaction: RepliableInteraction,
): VoiceBasedChannel | null =>
  (interaction.member as GuildMember | null)?.voice?.channel ?? null;

/**
 * Replies to an interaction, or edits the reply if one was already sent.
 * Safe to call more than once. Errors are logged, not thrown.
 * `ephemeral` (only visible to the user) only applies to the first reply.
 */
export const reply = async (
  interaction: RepliableInteraction,
  content: string,
  ephemeral = false,
) => {
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.editReply({ content });
    } else {
      await interaction.reply({
        content,
        flags: ephemeral ? MessageFlags.Ephemeral : undefined,
      });
    }
  } catch (error) {
    console.error("Failed to reply to interaction:", error);
  }
};
