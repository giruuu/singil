export const themeChoices = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof themeChoices)[number];
export type Scheme = "light" | "dark";

/** The device may report no preference at all, which counts as light. */
export const resolveScheme = (
  choice: ThemeChoice,
  device: string | null | undefined,
): Scheme =>
  choice === "system" ? (device === "dark" ? "dark" : "light") : choice;
