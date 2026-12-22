import type { Scheme } from "../domain/appearance";

const light = {
  bg: "#f7f8f5",
  surface: "#ffffff",
  ink: "#132f2b",
  // Hints and secondary text: at least 4.5:1 on surface and bg.
  muted: "#566a63",
  // Accent for text and icons.
  green: "#006753",
  primary: "#005c4c",
  onPrimary: "#ffffff",
  lime: "#d6f783",
  onLime: "#0b3b34",
  line: "#cfdad3",
  // Edges of controls: at least 3:1 on surface and bg.
  control: "#7b8f86",
  error: "#a4301f",
  danger: "#ad342f",
  dangerText: "#ad342f",
  tint: "#e4efe8",
  warm: "#ffebd5",
  onWarm: "#97430d",
  selected: "#dff5ad",
  onSelected: "#005a48",
  focus: "#6f9c24",
  highlight: "#e9fac9",
  notice: "#fff4e6",
  noticeLine: "#e5b98f",
  noticeText: "#6b3a17",
  // Brand surfaces stay deep green in both themes.
  hero: ["#003a35", "#006452"] as [string, string],
  heroFlat: "#003f36",
  heroText: "#d1eee4",
  // Decorative lines on the balance card.
  wave: "#bded85",
};
export type Palette = typeof light;

// Greens share one hue and rise in even steps of lightness. Lime leans toward
// that hue so it reads as an accent, not a second brand color.
const dark: Palette = {
  bg: "#101614",
  surface: "#1b2320",
  ink: "#e9f2ed",
  muted: "#a8b5af",
  green: "#90cdb5",
  primary: "#2d6d57",
  onPrimary: "#ffffff",
  lime: "#b1d391",
  onLime: "#113227",
  line: "#333f3a",
  control: "#78877f",
  error: "#ffb0a3",
  danger: "#b83c35",
  dangerText: "#ff9f94",
  tint: "#27332e",
  warm: "#472d1b",
  onWarm: "#ffbd90",
  selected: "#2b412e",
  onSelected: "#c3dfa8",
  focus: "#9bbf76",
  highlight: "#28392a",
  notice: "#33251a",
  noticeLine: "#7b5638",
  noticeText: "#f2d4b8",
  hero: ["#1d3e32", "#275b49"],
  heroFlat: "#224a3c",
  heroText: "#d5e8e0",
  wave: "#b1d391",
};
export const palettes: Record<Scheme, Palette> = { light, dark };
