import { ButtonInteraction } from "discord.js";
import { SOUND_BUTTON_PREFIX } from "../commands/soundboard";
import { handleSoundButton } from "./sound";

/** Handles the clicks of buttons whose customId starts with `prefix`. */
export interface ButtonHandler {
  prefix: string;
  execute: (interaction: ButtonInteraction) => Promise<void>;
}

/**
 * Every button handler, routed by customId prefix.
 * To add one (e.g. "guess:"): create a handler and add it here.
 */
export const buttonHandlers: ButtonHandler[] = [
  { prefix: SOUND_BUTTON_PREFIX, execute: handleSoundButton },
];

/** Finds the handler for a button customId, or undefined if none matches. */
export const findButtonHandler = (customId: string) =>
  buttonHandlers.find((handler) => customId.startsWith(handler.prefix));
