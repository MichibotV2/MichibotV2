import { VoiceState } from "discord.js";
import { config } from "../../config";
import { connectToChannel, playSound } from "../../voice";

/** Meows when someone joins a voice channel and sad-meows when someone leaves. */
export const onVoiceStateUpdate = (
  oldState: VoiceState,
  newState: VoiceState,
) => {
  // Ignore the bot's own voice state changes
  const memberId = newState.member?.id ?? oldState.member?.id;
  if (memberId === newState.client.user?.id) return;

  const joined = !oldState.channel && newState.channel;
  const left = oldState.channel && !newState.channel;

  if (joined) {
    playSound(connectToChannel(newState.channel), config.sounds.userJoined);
  } else if (left) {
    playSound(connectToChannel(oldState.channel), config.sounds.userLeft);
  }
  // Moving between channels does nothing
};
