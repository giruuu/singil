import type { Scheme } from "../domain/appearance";

const light = {
  bg: "#eff4f0",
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
  line: "#dbe5de",
  // Edges of controls: at least 3:1 on surface and bg.
  control: "#72867d",
  error: "#a4301f",
  danger: "#ad342f",
  dangerText: "#ad342f",
  tint: "#dcebe2",
  warm: "#ffebd5",
  onWarm: "#97430d",
  selected: "#dff5ad",
  onSelected: "#005a48",
  notice: "#fff4e6",
  noticeLine: "#e5b98f",
  noticeText: "#6b3a17",
  // Brand surfaces stay deep green in both themes.
  hero: ["#003a35", "#006452"] as [string, string],
  heroFlat: "#003f36",
  heroText: "#d1eee4",
  // The plain button on brand surfaces.
  paper: "#ffffff",
  onPaper: "#005a48",
  // Tells customers apart: background, then initials.
  people: [
    ["#dcebe2", "#006753"],
    ["#dde7f7", "#2b4d8c"],
    ["#eae2f6", "#5f3f8f"],
    ["#f8dfe7", "#8c2c52"],
    ["#f3eac3", "#655000"],
  ] as [string, string][],
  // Decorative lines behind a screen’s main point.
  wave: "#bded85",
  // Dims the screen behind the guided tour.
  scrim: "rgba(2,22,17,0.76)",
  // Frosted controls on brand surfaces.
  glass: "rgba(255,255,255,0.12)",
  glassLine: "rgba(255,255,255,0.2)",
  // Depth. Card shadows only fall downward, so rows that share a card
  // never shade each other.
  shadow: {
    card: "0px 1px 1px #0c342a0d, 0px 10px 18px -10px #0c342a40",
    button: "0px 5px 10px -4px #0c342a59",
    hero: "0px 12px 22px -8px #003a3573",
    nav: "0px -6px 16px #0c342a14",
  },
};
export type Palette = typeof light;

// Greens share one hue and rise in even steps of lightness. Lime leans toward
// that hue so it reads as an accent, not a second brand color.
const dark: Palette = {
  bg: "#101614",
  surface: "#1d2623",
  ink: "#e9f2ed",
  muted: "#a8b5af",
  green: "#90cdb5",
  primary: "#2d6d57",
  onPrimary: "#ffffff",
  lime: "#b1d391",
  onLime: "#113227",
  line: "#313d38",
  control: "#78877f",
  error: "#ffb0a3",
  danger: "#b83c35",
  dangerText: "#ff9f94",
  tint: "#27332e",
  warm: "#472d1b",
  onWarm: "#ffbd90",
  selected: "#2b412e",
  onSelected: "#c3dfa8",
  notice: "#33251a",
  noticeLine: "#7b5638",
  noticeText: "#f2d4b8",
  hero: ["#1d3e32", "#275b49"],
  heroFlat: "#224a3c",
  heroText: "#d5e8e0",
  paper: "#d5e8e0",
  onPaper: "#1b3d31",
  people: [
    ["#27332e", "#90cdb5"],
    ["#22304a", "#a9c3f2"],
    ["#33294a", "#cdb5f0"],
    ["#44262f", "#f2aec2"],
    ["#3a331a", "#e3cd7d"],
  ],
  wave: "#b1d391",
  scrim: "rgba(0,6,4,0.78)",
  glass: "rgba(255,255,255,0.1)",
  glassLine: "rgba(255,255,255,0.16)",
  shadow: {
    card: "0px 1px 1px #00000040, 0px 10px 18px -10px #000000b3",
    button: "0px 5px 10px -4px #00000099",
    hero: "0px 12px 22px -8px #000000b3",
    nav: "0px -6px 16px #00000059",
  },
};
export const palettes: Record<Scheme, Palette> = { light, dark };
