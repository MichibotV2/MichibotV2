import { Client, GatewayIntentBits } from "discord.js";

/** The single discord.js client shared by the bot and the HTTP API. */
export const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});
