import type { PreferenceStore } from "./preferences.ts";

/** What just happened: an entry was recorded, or a PIN was wrong. */
export type Cue = "saved" | "wrong";
export type Channel = "vibration" | "sound";
export type FeedbackDevice = Record<Channel, (cue: Cue) => void>;

export function createFeedback(
  device: FeedbackDevice,
  preferences: Pick<
    PreferenceStore,
    "vibration" | "setVibration" | "sound" | "setSound"
  >,
) {
  const on = {
    vibration: preferences.vibration(),
    sound: preferences.sound(),
  };
  function send(channel: Channel, cue: Cue) {
    if (!on[channel]) return;
    try {
      device[channel](cue);
    } catch {
      // A missing motor or speaker must never interrupt recording an entry.
    }
  }
  return {
    enabled: (channel: Channel) => on[channel],
    /** Takes effect at once, even when saving the choice fails. */
    set(channel: Channel, value: boolean) {
      on[channel] = value;
      if (value) send(channel, "saved");
      if (channel === "sound") preferences.setSound(value);
      else preferences.setVibration(value);
    },
    signal(cue: Cue) {
      send("vibration", cue);
      send("sound", cue);
    },
  };
}
export type FeedbackService = ReturnType<typeof createFeedback>;
