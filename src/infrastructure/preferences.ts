import type { SQLiteDatabase } from "expo-sqlite";
import type { PreferenceStore } from "../application/preferences";
import {
  addFlag,
  clearTheme,
  finishTutorial,
  hasFlag,
  needsTutorial,
  removeFlag,
  savedTheme,
  saveTheme,
} from "./schema.ts";

type Flag = "amounts_hidden" | "vibration_off" | "sound_on";

export function sqlitePreferences(db: SQLiteDatabase): PreferenceStore {
  // A row marks what differs from the default, so new installs need no rows.
  const has = (key: Flag) => !!db.getFirstSync(hasFlag, key);
  const mark = (key: Flag, on: boolean) => {
    db.runSync(on ? addFlag : removeFlag, key);
  };
  return {
    needsIntroduction: () => !!db.getFirstSync(needsTutorial),
    finishIntroduction: () => {
      db.runSync(finishTutorial);
    },
    amountsHidden: () => has("amounts_hidden"),
    setAmountsHidden: (hidden) => mark("amounts_hidden", hidden),
    vibration: () => !has("vibration_off"),
    setVibration: (on) => mark("vibration_off", !on),
    sound: () => has("sound_on"),
    setSound: (on) => mark("sound_on", on),
    theme() {
      const key = db.getFirstSync<{ key: string }>(savedTheme)?.key;
      return key === "theme_dark"
        ? "dark"
        : key === "theme_light"
          ? "light"
          : "system";
    },
    setTheme(choice) {
      db.withTransactionSync(() => {
        db.runSync(clearTheme);
        if (choice !== "system") db.runSync(saveTheme, "theme_" + choice);
      });
    },
  };
}
