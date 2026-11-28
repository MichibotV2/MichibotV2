import { Interaction } from "discord.js";
import { findCommand } from "../commands";
import { reply } from "../interactions";

/** Routes each slash command to its handler in commands/. */
export const onInteractionCreate = async (interaction: Interaction) => {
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
