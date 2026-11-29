import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { feed as feedMichi, formatCooldown } from "../../game";
import { Command } from "./types";
import { getCallerMichi } from "./michiHelpers";

/** /feed: Feed your Michi (once per hour). Rules live in src/game. */
export const feed: Command = {
  data: new SlashCommandBuilder()
    .setName("feed")
    .setDescription("Feed your Michi (once per hour)"),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const user = await getCallerMichi(interaction);
    if (!user) return;

    const result = feedMichi(user.get(), new Date());
    if (!result.ok) {
      await interaction.editReply(
        `${user.michiName} needs a moment, try again in ${formatCooldown(result.remainingMs)}.`,
      );
      return;
    }

    await user.update({
      fullness: result.state.fullness,
      xp: result.state.xp,
      level: result.state.level,
      currency: result.state.currency,
      lastFedAt: result.state.lastFedAt,
    });
    const levelUp = result.leveledUp
      ? `\n🎉 Level up! Now level ${result.state.level}.`
      : "";
    await interaction.editReply(
      `🍣 ${user.michiName} purrs! +${result.gainedXp} XP, +${result.gainedCoins} 🪙${levelUp}`,
    );
  },
};
