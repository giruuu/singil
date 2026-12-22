import type { SQLiteDatabase } from "expo-sqlite";
import type { PreferenceStore } from "../application/preferences";
import {
  amountsHidden,
  clearTheme,
  finishTutorial,
  hideAmounts,
  needsTutorial,
  savedTheme,
  saveTheme,
  showAmounts,
} from "./schema.ts";

export function sqlitePreferences(db: SQLiteDatabase): PreferenceStore {
  return {
    needsIntroduction: () => !!db.getFirstSync(needsTutorial),
    finishIntroduction: () => {
      db.runSync(finishTutorial);
    },
    amountsHidden: () => !!db.getFirstSync(amountsHidden),
    setAmountsHidden: (hidden) => {
      db.runSync(hidden ? hideAmounts : showAmounts);
    },
    theme() {
      const key = db.getFirstSync<{ key: string }>(savedTheme)?.key;
      return key === "theme_dark" ? "dark" : key === "theme_light" ? "light" : "system";
    },
    setTheme(choice) {
      db.withTransactionSync(() => {
        db.runSync(clearTheme);
        if (choice !== "system") db.runSync(saveTheme, "theme_" + choice);
      });
    },
  };
}
