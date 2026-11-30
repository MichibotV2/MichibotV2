import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from "discord.js";
import { listSounds } from "../../voice";
import { reply } from "../interactions";
import { Command } from "./types";

/** Prefix of every soundboard button's customId, e.g. "sound:meow.mp3". */
export const SOUND_BUTTON_PREFIX = "sound:";

/** Discord allows 5 rows of 5 buttons per message. */
export const MAX_SOUND_BUTTONS = 25;
const BUTTONS_PER_ROW = 5;
// Discord limits: customId up to 100 characters, label up to 80
const MAX_CUSTOM_ID_LENGTH = 100;
const MAX_LABEL_LENGTH = 80;

/** Label shown on a button: the file name without its extension. */
export const soundLabel = (sound: string) =>
  sound.replace(/\.[^.]+$/, "").slice(0, MAX_LABEL_LENGTH);

/**
 * Builds the button rows for a list of sound file names (max 25 buttons).
 * The customId holds the sound name, so buttons survive bot restarts.
 * `total` is how many sounds were playable, `shown` how many got a button.
 */
export const buildSoundboard = (sounds: string[]) => {
  const usable = sounds.filter(
    (sound) =>
      SOUND_BUTTON_PREFIX.length + sound.length <= MAX_CUSTOM_ID_LENGTH,
  );
  const shownSounds = usable.slice(0, MAX_SOUND_BUTTONS);

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < shownSounds.length; i += BUTTONS_PER_ROW) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    for (const sound of shownSounds.slice(i, i + BUTTONS_PER_ROW)) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`${SOUND_BUTTON_PREFIX}${sound}`)
          .setLabel(soundLabel(sound))
          .setStyle(ButtonStyle.Secondary),
      );
    }
    rows.push(row);
  }

  return { rows, shown: shownSounds.length, total: usable.length };
};

/** /soundboard: posts one button per sound; clicking plays it in your voice channel. */
export const soundboard: Command = {
  data: new SlashCommandBuilder()
    .setName("soundboard")
    .setDescription("Shows a button for each sound"),

  async execute(interaction) {
    const { rows, shown, total } = buildSoundboard(await listSounds());
    if (shown === 0) {
      await reply(interaction, "There are no sounds yet 😿", true);
      return;
    }

    let content = "🐱 Join a voice channel and click a sound!";
    if (total > shown) {
      content += `\nShowing the first ${shown} of ${total} sounds.`;
    }
    await interaction.reply({ content, components: rows });
  },
};
