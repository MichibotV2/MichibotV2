import fs from "fs";
import path from "path";
import { config } from "../config";

/**
 * Names of the playable audio files in assets/ (e.g. "meow.mp3").
 * Dropping a new file into assets/ makes it appear on the dashboard.
 */
export const listSounds = async (): Promise<string[]> => {
  const files = await fs.promises.readdir(config.sounds.dir);
  return files
    .filter((file) =>
      config.sounds.extensions.includes(path.extname(file).toLowerCase()),
    )
    .sort();
};

/** True only for an exact file name from listSounds() (blocks paths like "../.env"). */
export const isKnownSound = async (name: unknown): Promise<boolean> =>
  typeof name === "string" && (await listSounds()).includes(name);

/** Absolute path of a sound file (validate the name with isKnownSound first). */
export const soundPath = (name: string) => path.join(config.sounds.dir, name);
