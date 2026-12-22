import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import type { Cue, FeedbackDevice } from "../application/feedback";

const sources = {
  saved: require("../../assets/sounds/saved.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
};
// Loaded on first use, so nothing touches audio while sound is off.
const players: Partial<Record<Cue, AudioPlayer>> = {};
let ready: Promise<void> | undefined;

async function play(cue: Cue) {
  // Stay quiet in silent mode, and let the shop's music keep playing.
  ready ??= setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: "mixWithOthers",
  });
  await ready;
  const player = (players[cue] ??= createAudioPlayer(sources[cue]));
  await player.seekTo(0);
  player.play();
}

export const deviceFeedback: FeedbackDevice = {
  vibration(cue) {
    const { Success, Error } = Haptics.NotificationFeedbackType;
    Haptics.notificationAsync(cue === "saved" ? Success : Error).catch(
      () => {},
    );
  },
  sound(cue) {
    play(cue).catch(() => {});
  },
};
