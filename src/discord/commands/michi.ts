import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import { applyDecay, statBar, xpProgress } from "../../game";
import { Command } from "./types";
import { getCallerMichi } from "./michiHelpers";

/** /michi: shows the caller's Michi (stats are decayed for display, not saved). */
export const michi: Command = {
  data: new SlashCommandBuilder()
    .setName("michi")
    .setDescription("Show your Michi"),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const user = await getCallerMichi(interaction);
    if (!user) return;

    const state = applyDecay(user.get(), new Date());
    const { current, needed } = xpProgress(state.xp);
    const embed = new EmbedBuilder()
      .setTitle(`${user.michiName} 😺 Level ${state.level}`)
      .addFields(
        {
          name: "XP",
          value: `${statBar((current / needed) * 100)} ${current}/${needed}`,
        },
        {
          name: "Hunger",
          value: `${statBar(state.fullness)} ${state.fullness}/100`,
          inline: true,
        },
        {
          name: "Happiness",
          value: `${statBar(state.happiness)} ${state.happiness}/100`,
          inline: true,
        },
        { name: "Coins", value: `🪙 ${state.currency}`, inline: true },
      );
    await interaction.editReply({ embeds: [embed] });
  },
};
