import { VoiceConnection, VoiceConnectionStatus } from "@discordjs/voice";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from "discord.js";
import { GUESS, GuessRound, startRound } from "../../game";
import {
  connectToChannel,
  hasInactivityMonitor,
  listSounds,
  playSound,
} from "../../voice";
import { getMemberVoiceChannel, reply } from "../interactions";
import { soundLabel } from "./soundboard";
import { Command } from "./types";

/** Prefix of every guess button's customId: "guess:<roundId>:<sound>". */
export const GUESS_BUTTON_PREFIX = "guess:";

/** Discord limits customId to 100 characters. */
const MAX_CUSTOM_ID_LENGTH = 100;

/** Builds the customId of an option button. */
export const guessCustomId = (roundId: string, sound: string) =>
  `${GUESS_BUTTON_PREFIX}${roundId}:${sound}`;

/** Splits a guess customId into the round id and the sound. */
export const parseGuessCustomId = (customId: string) => {
  const rest = customId.slice(GUESS_BUTTON_PREFIX.length);
  const separator = rest.indexOf(":");
  if (separator === -1) return null;
  return {
    roundId: rest.slice(0, separator),
    sound: rest.slice(separator + 1),
  };
};

/** The option buttons of a round. `disabled` is used once the round is over. */
export const buildGuessButtons = (round: GuessRound, disabled = false) => {
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const sound of round.options) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(guessCustomId(round.id, sound))
        .setLabel(soundLabel(sound))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
    );
  }
  return [row];
};

/** Leaves the voice channel after a round, unless a /join monitor is running there. */
const leaveVoice = (guildId: string, connection: VoiceConnection) => {
  if (hasInactivityMonitor(guildId)) return;
  if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
    connection.destroy();
  }
};

/** /guess: plays a mystery sound; the first to click the right button wins coins. */
export const guess: Command = {
  data: new SlashCommandBuilder()
    .setName("guess")
    .setDescription("Guess the meow: name the mystery sound to win coins"),

  async execute(interaction) {
    const channel = getMemberVoiceChannel(interaction);
    if (!interaction.guildId || !channel) {
      await reply(interaction, "Join a voice channel first", true);
      return;
    }

    // Only sounds whose button customId fits Discord's limit can be options
    const sounds = (await listSounds()).filter(
      (sound) => guessCustomId("999999", sound).length <= MAX_CUSTOM_ID_LENGTH,
    );
    if (sounds.length < GUESS.minSounds) {
      await reply(
        interaction,
        `I need at least ${GUESS.minSounds} sounds to play 😿`,
        true,
      );
      return;
    }

    const round = startRound(interaction.guildId, sounds);
    if (!round) {
      await reply(interaction, "A round is already running!", true);
      return;
    }

    try {
      const connection = connectToChannel(channel);
      playSound(connection, round.answer);
      // Leave when the round ends, however it ends
      round.onEnd(() => leaveVoice(round.guildId, connection));
    } catch (error) {
      round.expire();
      throw error;
    }

    await interaction.reply({
      content: "Which sound was that? 🎧",
      components: buildGuessButtons(round),
    });

    // Nobody got it in time: reveal the answer. The timer must not keep the process alive.
    const timer = setTimeout(async () => {
      if (!round.expire()) return;
      try {
        await interaction.editReply({
          content: `⏰ Time's up! It was **${soundLabel(round.answer)}**.`,
          components: buildGuessButtons(round, true),
        });
      } catch (error) {
        console.error("Failed to reveal the guess answer:", error);
      }
    }, GUESS.timeoutMs);
    timer.unref();
    round.onEnd(() => clearTimeout(timer));
  },
};
