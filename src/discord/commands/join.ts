import { SlashCommandBuilder } from "discord.js";
import { connectToChannel, startInactivityMonitor } from "../../voice";
import { getMemberVoiceChannel, reply } from "../interactions";
import { Command } from "./types";

/** /join: the bot joins your voice channel, stays, and meows at quiet users. */
export const join: Command = {
  data: new SlashCommandBuilder()
    .setName("join")
    .setDescription("Joins and listens"),

  async execute(interaction) {
    const channel = getMemberVoiceChannel(interaction);
    if (!channel) {
      await reply(interaction, "You need to be in a voice channel!", true);
      return;
    }

    const connection = connectToChannel(channel);
    startInactivityMonitor(connection, channel);
    await reply(interaction, "Michibot joined", true);
  },
};
