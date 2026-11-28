import { ChatInputCommandInteraction, SharedSlashCommand } from "discord.js";

/** A slash command: its definition (sent to Discord) and its handler. */
export interface Command {
  data: SharedSlashCommand;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}
