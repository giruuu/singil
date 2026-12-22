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
};
export type Palette = typeof light;

const dark: Palette = {
  bg: "#101614",
  surface: "#1a2320",
  ink: "#e9f2ed",
  muted: "#a8b5af",
  green: "#93c9b5",
  primary: "#2a6b5c",
  onPrimary: "#ffffff",
  lime: "#c6dc8b",
  onLime: "#0b3b34",
  line: "#333f3a",
  control: "#78877f",
  error: "#ffb0a3",
  danger: "#b83c35",
  dangerText: "#ff9f94",
  tint: "#27332e",
  warm: "#472d1b",
  onWarm: "#ffbd90",
  selected: "#363f28",
  onSelected: "#cfe09f",
  focus: "#a3c168",
  highlight: "#2e3926",
  notice: "#33251a",
  noticeLine: "#7b5638",
  noticeText: "#f2d4b8",
  hero: ["#12423b", "#245c4f"],
  heroFlat: "#184a41",
  heroText: "#d5e8e0",
};
export const palettes: Record<Scheme, Palette> = { light, dark };
