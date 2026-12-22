import { test } from "node:test";
import assert from "node:assert/strict";
import { createFeedback } from "../src/application/feedback.ts";

function setup({ vibration = true, sound = false, device = {}, save = () => {} } = {}) {
  const cues = [];
  const feedback = createFeedback(
    {
      vibration: (cue) => cues.push("vibration:" + cue),
      sound: (cue) => cues.push("sound:" + cue),
      ...device,
    },
    { vibration: () => vibration, sound: () => sound, setVibration: save, setSound: save },
  );
  return { cues, feedback };
}

test("only the channels that are on are used", () => {
  const { cues, feedback } = setup();
  feedback.signal("wrong");
  assert.deepEqual(cues, ["vibration:wrong"]);
  feedback.set("vibration", false);
  feedback.signal("saved");
  assert.deepEqual(cues, ["vibration:wrong"]);
  feedback.set("sound", true); // plays a sample
  feedback.signal("wrong");
  assert.deepEqual(cues, ["vibration:wrong", "sound:saved", "sound:wrong"]);
});

test("a device failure never reaches the caller or the other channel", () => {
  const { cues, feedback } = setup({
    sound: true,
    device: { vibration: () => { throw new Error("no motor"); } },
  });
  feedback.signal("saved");
  assert.deepEqual(cues, ["sound:saved"]);
});

test("switching off works even when the choice cannot be saved", () => {
  const { cues, feedback } = setup({ save: () => { throw new Error("disk full"); } });
  assert.throws(() => feedback.set("vibration", false), /disk full/);
  feedback.signal("saved");
  assert.deepEqual(cues, []);
});
