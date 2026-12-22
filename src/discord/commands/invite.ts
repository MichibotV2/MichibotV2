import {
  MessageFlags,
  OAuth2Scopes,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { config } from "../../config";
import { Command } from "./types";

/** Builds the link that adds the bot to any server, with the permissions it needs. */
export const buildInviteUrl = (clientId: string): string => {
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: String(
      PermissionFlagsBits.ViewChannel |
        PermissionFlagsBits.SendMessages |
        PermissionFlagsBits.Connect |
        PermissionFlagsBits.Speak,
    ),
    scope: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands].join(" "),
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
};

export const invite: Command = {
  data: new SlashCommandBuilder()
    .setName("invite")
    .setDescription("Say hello and get a link to add Michibot to any server"),

  async execute(interaction) {
    // Ephemeral: only the user who ran the command can see the reply
    await interaction.reply({
      content: `Meow, hello ${interaction.user.displayName}! 🐱 Add me to any server: ${buildInviteUrl(config.discord.clientId)}`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
