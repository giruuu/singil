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
  bg: "#0e1815",
  surface: "#18251f",
  ink: "#e9f2ed",
  muted: "#a5b7af",
  green: "#83d8bb",
  primary: "#0b7762",
  onPrimary: "#ffffff",
  lime: "#cdee7c",
  onLime: "#0b3b34",
  line: "#30413a",
  control: "#74897f",
  error: "#ffb0a3",
  danger: "#b83c35",
  dangerText: "#ff9f94",
  tint: "#24372f",
  warm: "#472d1b",
  onWarm: "#ffbd90",
  selected: "#37491f",
  onSelected: "#d9f58f",
  focus: "#a9d657",
  highlight: "#2f4220",
  notice: "#33251a",
  noticeLine: "#7b5638",
  noticeText: "#f2d4b8",
  hero: ["#00403a", "#006855"],
  heroFlat: "#004a40",
  heroText: "#d1eee4",
};
export const palettes: Record<Scheme, Palette> = { light, dark };
