import { ChatInputCommandInteraction } from "discord.js";
import { User } from "../../db";

/** The caller's Michi, or null after telling them to run /create. */
export const getCallerMichi = async (
  interaction: ChatInputCommandInteraction,
) => {
  const user = await User.findByPk(interaction.user.id);
  if (!user) {
    await interaction.editReply("You don't have a Michi yet. Use /create! 🐱");
  }
  return user;
};
