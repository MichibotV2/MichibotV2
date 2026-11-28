import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { User } from "../../db";
import { Command } from "./types";

/** /create: creates (or shows) the caller's Michi profile. */
export const create: Command = {
  data: new SlashCommandBuilder()
    .setName("create")
    .setDescription("Create your Michi"),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const [user, created] = await User.findOrCreate({
      where: { id: interaction.user.id },
      defaults: { id: interaction.user.id, michiName: "DefaultMichi" },
    });

    const welcome = created
      ? `Welcome, ${interaction.user.username}! Your Michi has been created.\n`
      : "";

    await interaction.editReply(
      `${welcome}Michi Name: ${user.michiName}\nCurrency: ${user.currency}\nLevel: ${user.level}`,
    );
  },
};
