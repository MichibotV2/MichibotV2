import {
  EmbedBuilder,
  InteractionContextType,
  SlashCommandBuilder,
} from "discord.js";
import { getGuildLeaderboard } from "../../db";
import { findRank } from "../../game";
import { Command } from "./types";

const TOP = 10;
const MEDALS = ["🥇", "🥈", "🥉"];

/** /leaderboard: the top 10 Michis among this server's members. */
export const leaderboard: Command = {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Show the top Michis of this server")
    .setContexts(InteractionContextType.Guild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply("This command only works in a server.");
      return;
    }
    await interaction.deferReply();

    const ranked = await getGuildLeaderboard(interaction.guild);
    if (ranked.length === 0) {
      await interaction.editReply("No Michis here yet. Use /create! 🐱");
      return;
    }

    const lines = ranked
      .slice(0, TOP)
      .map(
        (entry) =>
          `${MEDALS[entry.rank - 1] ?? `**#${entry.rank}**`} ${entry.michiName} (<@${entry.userId}>) Lv ${entry.level}`,
      );

    // Show the caller's rank when they are outside the top 10
    const mine = findRank(ranked, interaction.user.id);
    if (mine && mine.rank > TOP) {
      lines.push(
        "…",
        `You: **#${mine.rank}** ${mine.michiName} Lv ${mine.level}`,
      );
    }

    const embed = new EmbedBuilder()
      .setTitle(`🏆 ${interaction.guild.name} leaderboard`)
      .setDescription(lines.join("\n"));
    await interaction.editReply({
      embeds: [embed],
      allowedMentions: { parse: [] }, // show mentions without pinging anyone
    });
  },
};
