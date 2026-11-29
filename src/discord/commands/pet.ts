import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { pet as petMichi, formatCooldown } from "../../game";
import { Command } from "./types";
import { getCallerMichi } from "./michiHelpers";

/** /pet: Pet your Michi (every 10 minutes). Rules live in src/game. */
export const pet: Command = {
  data: new SlashCommandBuilder()
    .setName("pet")
    .setDescription("Pet your Michi (every 10 minutes)"),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const user = await getCallerMichi(interaction);
    if (!user) return;

    const result = petMichi(user.get(), new Date());
    if (!result.ok) {
      await interaction.editReply(
        `${user.michiName} needs a moment, try again in ${formatCooldown(result.remainingMs)}.`,
      );
      return;
    }

    await user.update({
      happiness: result.state.happiness,
      xp: result.state.xp,
      level: result.state.level,
      currency: result.state.currency,
      lastPetAt: result.state.lastPetAt,
    });
    const levelUp = result.leveledUp
      ? `\n🎉 Level up! Now level ${result.state.level}.`
      : "";
    await interaction.editReply(
      `💕 ${user.michiName} purrs! +${result.gainedXp} XP, +${result.gainedCoins} 🪙${levelUp}`,
    );
  },
};
