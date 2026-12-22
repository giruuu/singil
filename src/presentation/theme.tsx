import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert, Appearance, useColorScheme } from "react-native";
import type { PreferencesService } from "../application/preferences";
import {
  resolveScheme,
  type Scheme,
  type ThemeChoice,
} from "../domain/appearance";
import { palettes, type Palette } from "./palette";

type Theme = {
  colors: Palette;
  scheme: Scheme;
  choice: ThemeChoice;
  choose: (choice: ThemeChoice) => void;
};
const ThemeContext = createContext<Theme | null>(null);

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme needs a ThemeProvider");
  return theme;
}

export function ThemeProvider({
  preferences,
  children,
}: {
  preferences: Pick<PreferencesService, "theme" | "setTheme">;
  children: ReactNode;
}) {
  const [choice, setChoice] = useState(() => preferences.theme());
  const scheme = resolveScheme(choice, useColorScheme());

  // Native alerts, keyboards and share sheets follow the same choice.
  useEffect(() => {
    Appearance.setColorScheme(choice === "system" ? "unspecified" : choice);
  }, [choice]);

  const value = useMemo<Theme>(
    () => ({
      colors: palettes[scheme],
      scheme,
      choice,
      choose(next) {
        setChoice(next);
        try {
          preferences.setTheme(next);
        } catch {
          Alert.alert(
            "Couldn’t save this setting",
            "It may change back the next time Singil opens.",
          );
        }
      },
    }),
    [scheme, choice, preferences],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/** Builds styles once per palette. */
export function perPalette<T>(make: (colors: Palette) => T) {
  const built = new Map<Palette, T>();
  return (colors: Palette) => {
    let styles = built.get(colors);
    if (!styles) built.set(colors, (styles = make(colors)));
    return styles;
  };
}
/** Turns a style factory into a hook that follows the current theme. */
export function themed<T>(make: (colors: Palette) => T) {
  const styles = perPalette(make);
  return () => styles(useTheme().colors);
}
