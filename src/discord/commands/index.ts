import { create } from "./create";
import { feed } from "./feed";
import { guess } from "./guess";
import { invite } from "./invite";
import { join } from "./join";
import { leaderboard } from "./leaderboard";
import { michi } from "./michi";
import { pet } from "./pet";
import { rename } from "./rename";
import { ping } from "./ping";
import { soundboard } from "./soundboard";
import { Command } from "./types";

/**
 * Every slash command the bot supports.
 * To add one: create a file in this folder exporting a `Command`, then add it here.
 */
export const commands: Command[] = [
  ping,
  join,
  create,
  michi,
  feed,
  pet,
  rename,
  soundboard,
  leaderboard,
  guess,
  invite,
];

/** Finds a registered slash command by name, or undefined if there is none. */
export const findCommand = (name: string) =>
  commands.find((command) => command.data.name === name);

export type { Command };
