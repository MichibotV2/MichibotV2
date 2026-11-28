import { Client, Events } from "discord.js";
import { config } from "../config";
import { onInteractionCreate } from "./events/interactionCreate";
import { onVoiceStateUpdate } from "./events/voiceStateUpdate";
import { registerCommands } from "./registerCommands";

/** Wires the Discord event handlers, logs in, and registers slash commands. */
export const startDiscordBot = async (client: Client) => {
  client.once(Events.ClientReady, async (readyClient) => {
    console.log(`Logged in as ${readyClient.user.tag}`);
    try {
      await registerCommands();
    } catch (error) {
      console.error("Failed to register slash commands:", error);
    }
  });

  client.on(Events.InteractionCreate, onInteractionCreate);

  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    try {
      onVoiceStateUpdate(oldState, newState);
    } catch (error) {
      console.error("Error handling voice state update:", error);
    }
  });

  await client.login(config.discord.token);
};
