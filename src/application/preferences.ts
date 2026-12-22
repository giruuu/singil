import { themeChoices, type ThemeChoice } from "../domain/appearance.ts";

/** Settings of this installation. They never travel in a ledger backup. */
export interface PreferenceStore {
  needsIntroduction(): boolean;
  finishIntroduction(): void;
  amountsHidden(): boolean;
  setAmountsHidden(hidden: boolean): void;
  vibration(): boolean;
  setVibration(on: boolean): void;
  sound(): boolean;
  setSound(on: boolean): void;
  theme(): ThemeChoice;
  setTheme(choice: ThemeChoice): void;
}

export function createPreferences(store: PreferenceStore) {
  return {
    ...store,
    setTheme(choice: ThemeChoice) {
      if (!themeChoices.includes(choice)) throw new Error("Invalid theme");
      store.setTheme(choice);
    },
  };
}
export type PreferencesService = ReturnType<typeof createPreferences>;
