import { REST, Routes } from "discord.js";
import { config } from "../config";
import { commands } from "./commands";

/**
 * Sends the slash command definitions to Discord.
 * - With DEV_GUILD_ID: only in that guild, and changes show up instantly.
 * - Without it: globally, which can take a while to appear.
 */
export const registerCommands = async () => {
  const { token, clientId, devGuildId } = config.discord;
  const rest = new REST({ version: "10" }).setToken(token);
  const body = commands.map((command) => command.data.toJSON());

  const route = devGuildId
    ? Routes.applicationGuildCommands(clientId, devGuildId)
    : Routes.applicationCommands(clientId);

  await rest.put(route, { body });
  console.log(
    `Registered ${body.length} slash commands ${devGuildId ? `in guild ${devGuildId}` : "globally"}.`,
  );
};
