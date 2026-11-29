import { Interaction } from "discord.js";
import { findButtonHandler } from "../buttons";
import { findCommand } from "../commands";
import { reply } from "../interactions";

/** Routes slash commands to commands/ and button clicks to buttons/. */
export const onInteractionCreate = async (interaction: Interaction) => {
  if (interaction.isButton()) {
    // Route by customId prefix (e.g. "sound:"); unknown buttons are ignored
    const handler = findButtonHandler(interaction.customId);
    if (!handler) return;
    try {
      await handler.execute(interaction);
    } catch (error) {
      console.error(`Error handling button ${interaction.customId}:`, error);
      await reply(interaction, "Something went wrong 😿", true);
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = findCommand(interaction.commandName);
  if (!command) {
    await reply(interaction, "Unknown command", true);
    return;
  }

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Error running /${interaction.commandName}:`, error);
    await reply(interaction, "Something went wrong 😿", true);
  }
};
