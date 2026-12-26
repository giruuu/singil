import { SvgXml } from "react-native-svg";
import { useTheme } from "./theme";

// One family: a 24-unit grid, 2-unit rounded lines, and a soft fill on the
// main shape. Each symbol has one meaning across the app.
const box =
  '<path d="M4 8.5h16V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18Z"';
const shapes = {
  // Tabs
  home: [
    '<path d="M5 3.5h14l2 5.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"',
    '<path d="M4.5 12v6a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-6M10 20.5V16h4v4.5"/>',
  ],
  users: [
    '<path d="M9 4a3.75 3.75 0 1 1 0 7.5A3.75 3.75 0 0 1 9 4ZM2.5 20c0-3.2 2.8-5 6.5-5s6.5 1.8 6.5 5Z"',
    '<path d="M16 4.3a3.75 3.75 0 0 1 0 6.9M18.5 15.6c1.9.8 3 2.3 3 4.4"/>',
  ],
  history: ['<circle cx="12" cy="12" r="9"', '<path d="M12 7v5l3.5 2"/>'],
  settings: [
    '<path d="M9 4.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM15 14.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z"',
    '<path d="M3 7h3.5M11.5 7H21M3 17h9.5M17.5 17H21"/>',
  ],
  // Money: utang goes up, bayad comes down
  up: ["", '<path d="M12 19.5v-15M5.5 11 12 4.5l6.5 6.5"/>'],
  down: ["", '<path d="M12 4.5v15M5.5 13l6.5 6.5 6.5-6.5"/>'],
  plus: ["", '<path d="M12 5v14M5 12h14"/>'],
  // Things
  receipt: [
    '<path d="M4.5 21V5.5a2.5 2.5 0 0 1 2.5-2.5h10a2.5 2.5 0 0 1 2.5 2.5V21L17 19l-2.5 2-2.5-2-2.5 2L7 19Z"',
    '<path d="M8.5 8h7M8.5 12.5h4"/>',
  ],
  person: [
    '<path d="M12 3.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4.5 20.5c0-3.4 3.2-5.5 7.5-5.5s7.5 2.1 7.5 5.5Z"',
    "",
  ],
  addPerson: [
    '<path d="M9.5 4a3.75 3.75 0 1 1 0 7.5 3.75 3.75 0 0 1 0-7.5ZM3 20c0-3.2 2.8-5 6.5-5s6.5 1.8 6.5 5Z"',
    '<path d="M19 7.5v6M16 10.5h6"/>',
  ],
  entries: [
    '<rect x="3.5" y="3.5" width="17" height="17" rx="3"',
    '<path d="M8 8.5h8M8 12h8M8 15.5h4.5"/>',
  ],
  message: [
    '<path d="M5.5 4h13A2.5 2.5 0 0 1 21 6.5v8a2.5 2.5 0 0 1-2.5 2.5H12l-4.5 4v-4h-2A2.5 2.5 0 0 1 3 14.5v-8A2.5 2.5 0 0 1 5.5 4Z"',
    '<path d="M8 8.5h8M8 12.5h4.5"/>',
  ],
  backup: [
    box,
    '<path d="M5.5 3.5h13L20 8.5H4ZM12 11.5v5.5M9.5 14.5 12 17l2.5-2.5"/>',
  ],
  restore: [
    box,
    '<path d="M5.5 3.5h13L20 8.5H4ZM12 17v-5.5M9.5 14l2.5-2.5 2.5 2.5"/>',
  ],
  lock: [
    '<rect x="4.5" y="10" width="15" height="11" rx="2.5"',
    '<path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2"/>',
  ],
  key: [
    '<path d="M8 11a4.75 4.75 0 1 1 0 9.5 4.75 4.75 0 0 1 0-9.5Z"',
    '<path d="M11.4 12.4 20 3.8M16 7.8l3 3"/>',
  ],
  face: [
    "",
    '<path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16M8.5 9v1M15.5 9v1M12 9v4h-1M8.5 16q3.5 2 7 0"/>',
  ],
  book: [
    '<path d="M12 6.5C10 4.8 7 4.2 3 4.5V18c4-.3 7 .3 9 2 2-1.7 5-2.3 9-2V4.5c-4-.3-7 .3-9 2Z"',
    '<path d="M12 6.5V20"/>',
  ],
  tour: ['<circle cx="12" cy="12" r="9"', '<path d="m15.5 8.5-2 5-5 2 2-5Z"/>'],
  vibration: [
    '<rect x="7.5" y="3" width="9" height="18" rx="2.5"',
    '<path d="M3.5 9v6M20.5 9v6M11.5 17.5h1"/>',
  ],
  sound: [
    '<path d="M11.5 4.5 7 8.5H3.5v7H7l4.5 4Z"',
    '<path d="M15 9.3a4 4 0 0 1 0 5.4M17.8 6.5a8 8 0 0 1 0 11"/>',
  ],
  // Controls
  eye: [
    '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"',
    '<circle cx="12" cy="12" r="2.75"/>',
  ],
  hidden: [
    "",
    '<path d="m3.5 3.5 17 17M9.5 5.3Q10.7 5 12 5c6.5 0 10 7 10 7s-.9 1.8-2.7 3.6M16.5 18Q14.4 19 12 19C5.5 19 2 12 2 12s1.5-3 4.5-5M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ],
  search: [
    '<circle cx="10.5" cy="10.5" r="7"',
    '<path d="m15.7 15.7 4.8 4.8"/>',
  ],
  check: ["", '<path d="m4.5 12.5 5 5 10-11"/>'],
  back: ["", '<path d="M19.5 12h-15M11 5.5 4.5 12l6.5 6.5"/>'],
  erase: [
    '<path d="M8.5 5.5h10A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-10L2.5 12Z"',
    '<path d="m11 9.5 5 5M16 9.5l-5 5"/>',
  ],
  right: ["", '<path d="m9 5.5 6.5 6.5L9 18.5"/>'],
} satisfies Record<string, [soft: string, line: string]>;

export type IconName = keyof typeof shapes;
export const iconSizes = { sm: 18, md: 24, lg: 30 };

export function Icon({
  name,
  color,
  size = "md",
  fill = 0.18,
}: {
  name: IconName;
  color?: string;
  size?: keyof typeof iconSizes;
  /** Strength of the soft fill, from 0 (outline only) to 1. */
  fill?: number;
}) {
  const c = useTheme().colors;
  const [soft, line] = shapes[name];
  const body = soft && `${soft} fill="currentColor" fill-opacity="${fill}"/>`;
  return (
    <SvgXml
      xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}${line}</svg>`}
      width={iconSizes[size]}
      height={iconSizes[size]}
      color={color ?? c.green}
    />
  );
}
