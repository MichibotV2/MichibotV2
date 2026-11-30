import { ButtonInteraction, GuildMember } from "discord.js";
import { User } from "../../db";
import { GAME, GUESS, getRound } from "../../game";
import { buildGuessButtons, parseGuessCustomId } from "../commands/guess";
import { soundLabel } from "../commands/soundboard";
import { reply } from "../interactions";

/** Name for a Michi auto-created for a winner: their display name, max 24 chars. */
export const defaultMichiName = (displayName: string | null | undefined) =>
  displayName?.trim().slice(0, GAME.nameMaxLength).trim() || "Michi";

/** Gives the winner coins. Creates their user row if they have no Michi yet. */
const rewardWinner = async (userId: string, displayName: string) => {
  const [user] = await User.findOrCreate({
    where: { id: userId },
    defaults: { id: userId, michiName: defaultMichiName(displayName) },
  });
  user.currency += GUESS.reward;
  await user.save();
};

/** Handles a "guess:<roundId>:<sound>" click. */
export const handleGuessButton = async (interaction: ButtonInteraction) => {
  const parsed = parseGuessCustomId(interaction.customId);
  const round = interaction.guildId ? getRound(interaction.guildId) : undefined;
  if (!parsed || !round || round.id !== parsed.roundId) {
    await reply(interaction, "This round is over", true);
    return;
  }

  const result = round.guess(interaction.user.id, parsed.sound);
  if (result.kind === "over") {
    await reply(interaction, "This round is over", true);
  } else if (result.kind === "already-guessed") {
    await reply(interaction, "You already guessed this round 🙀", true);
  } else if (result.kind === "wrong") {
    await reply(interaction, "Nope 🙀", true);
  } else {
    const displayName =
      (interaction.member as GuildMember | null)?.displayName ??
      interaction.user.globalName ??
      interaction.user.username;
    await interaction.update({
      content: `🎉 <@${interaction.user.id}> got it! It was **${soundLabel(round.answer)}**. +${GUESS.reward} 🪙`,
      components: buildGuessButtons(round, true),
    });
    try {
      await rewardWinner(interaction.user.id, displayName);
    } catch (error) {
      console.error("Failed to reward the guess winner:", error);
    }
  }
};
