import { s as common } from "./styles";
import { Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const icons = {
  settings: svg(
    '<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  ),
  lock: svg(
    '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3m-4 4v3"/>',
  ),
  home: svg(
    '<path d="M3 10.5a3 3 0 0 1 1.1-2.3l6-4.9a3 3 0 0 1 3.8 0l6 4.9a3 3 0 0 1 1.1 2.3V18a3 3 0 0 1-3 3h-3.5v-5a2.5 2.5 0 0 0-5 0v5H6a3 3 0 0 1-3-3Z"/>',
  ),
  users: svg(
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1c0-3 2.9-5 6.5-5s6.5 2 6.5 5v1M15.5 4.7a3.5 3.5 0 0 1 0 6.6M17.5 14.5c2.5.8 4 2.4 4 4.5v1"/>',
  ),
  history: svg(
    '<path d="M3 4.5V10h5.5M3.2 10a9 9 0 1 1 .6 5.7M12 7.5V12l3 2"/>',
  ),
  plus: svg('<path d="M12 4v16M4 12h16"/>'),
  down: svg('<path d="M12 4v16m-6.5-6.5L12 20l6.5-6.5"/>'),
  up: svg('<path d="M12 20V4m-6.5 6.5L12 4l6.5 6.5"/>'),
  back: svg('<path d="M20 12H4m6.5-6.5L4 12l6.5 6.5"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5 5"/>'),
  check: svg('<path d="m4.5 12.5 5 5 10-11"/>'),
  eye: svg(
    '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  ),
  hidden: svg(
    '<path d="m3 3 18 18M9.5 5.3Q10.7 5 12 5c6.5 0 10 7 10 7s-.9 1.8-2.7 3.6M16.5 18Q14.4 19 12 19C5.5 19 2 12 2 12s1.5-3 4.5-5M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ),
  right: svg('<path d="m9 5.5 6.5 6.5L9 18.5"/>'),
  receipt: svg(
    '<path d="M4.5 21V5.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3V21L17 19l-2.5 2-2.5-2-2.5 2L7 19Z M8.5 8h7m-7 4h4m3 0h.1"/>',
  ),
};
export function Icon({
  name,
  color = "#006753",
  size = 22,
}: {
  name: keyof typeof icons;
  color?: string;
  size?: number;
}) {
  return <SvgXml xml={icons[name]} width={size} height={size} color={color} />;
}

export function ScreenHeader({
  title,
  onBack,
  disabled = false,
}: {
  title?: string;
  onBack: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={common.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onBack}
        hitSlop={6}
        style={({ pressed }) => [common.link, (pressed || disabled) && { opacity: 0.5 }]}
      >
        <Icon name="back" color="#006753" size={22} />
        <Text style={common.green}>Back</Text>
      </Pressable>
      {title && <Text accessibilityRole="header" style={common.screenTitle}>{title}</Text>}
    </View>
  );
}
