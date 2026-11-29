import { escapeMarkdown, MessageFlags, SlashCommandBuilder } from "discord.js";
import { GAME, validateName } from "../../game";
import { Command } from "./types";
import { getCallerMichi } from "./michiHelpers";

/** /rename: changes the name of the caller's Michi. */
export const rename: Command = {
  data: new SlashCommandBuilder()
    .setName("rename")
    .setDescription("Rename your Michi")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("The new name")
        .setRequired(true)
        .setMinLength(GAME.nameMinLength)
        .setMaxLength(GAME.nameMaxLength),
    ),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const user = await getCallerMichi(interaction);
    if (!user) return;

    const name = validateName(interaction.options.getString("name", true));
    if (!name) {
      await interaction.editReply(
        `The name must have ${GAME.nameMinLength}-${GAME.nameMaxLength} characters.`,
      );
      return;
    }

    // Escape markdown so a name can't format or break other messages
    const safeName = escapeMarkdown(name);
    await user.update({ michiName: safeName });
    await interaction.editReply(`Your Michi is now called ${safeName}! 🐱`);
  },
};
