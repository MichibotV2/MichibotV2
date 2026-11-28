import {
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  VoiceConnection,
  VoiceConnectionStatus,
} from "@discordjs/voice";
import { soundPath } from "./sounds";

interface PlaySoundOptions {
  /** Leave the voice channel when the sound finishes (default: false) */
  disconnectAfter?: boolean;
}

/**
 * Plays a sound from assets/ on an existing voice connection.
 * @param sound - file name inside assets/, e.g. "meow.mp3"
 */
export const playSound = (
  connection: VoiceConnection,
  sound: string,
  { disconnectAfter = false }: PlaySoundOptions = {},
) => {
  const player = createAudioPlayer();

  let finished = false;
  const onFinished = () => {
    if (finished) return;
    finished = true;
    if (
      disconnectAfter &&
      connection.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      connection.destroy();
    }
  };

  player.on(AudioPlayerStatus.Idle, onFinished);
  player.on("error", (error) => {
    console.error(`Error playing ${sound}:`, error.message);
    onFinished();
  });

  console.log("Playing sound:", sound);
  player.play(createAudioResource(soundPath(sound)));
  connection.subscribe(player);

  return player;
};
