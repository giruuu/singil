import { useCommon, type CommonStyles } from "./styles";
import { perPalette, useTheme } from "./theme";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, SvgXml } from "react-native-svg";
import { peso } from "../domain/money";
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
  share: svg(
    '<path d="M12 15V3.5m-4.5 4L12 3l4.5 4.5M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6"/>',
  ),
  right: svg('<path d="m9 5.5 6.5 6.5L9 18.5"/>'),
  receipt: svg(
    '<path d="M4.5 21V5.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3V21L17 19l-2.5 2-2.5-2-2.5 2L7 19Z M8.5 8h7m-7 4h4m3 0h.1"/>',
  ),
};
export function Icon({
  name,
  color,
  size = 22,
}: {
  name: keyof typeof icons;
  color?: string;
  size?: number;
}) {
  const c = useTheme().colors;
  return (
    <SvgXml
      xml={icons[name]}
      width={size}
      height={size}
      color={color ?? c.green}
    />
  );
}

/** A button that visibly reacts while it is pressed. */
export function Tap({
  style,
  ...props
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    />
  );
}

/** Styles for row `index` of `count` so that together they form one card. */
export const slice = (s: CommonStyles, index: number, count: number) => [
  s.slice,
  index === 0 && s.sliceFirst,
  index === count - 1 && s.sliceLast,
];

const waves = perPalette((c) =>
  Array.from({ length: 18 }, (_, j) => (
    <Path
      key={j}
      d={`M ${j * 5} 130 Q 72 ${120 + j * 2} 107 ${56 + j * 3} T 190 ${4 + j * 4}`}
      fill="none"
      stroke={c.wave}
      opacity={0.38}
    />
  )),
);

export function BalanceCard({
  label,
  amount,
  masked = false,
  action,
  children,
}: {
  label: string;
  amount: number;
  masked?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const c = useTheme().colors;
  const { width } = useWindowDimensions();
  const fontSize = Math.min(40, Math.max(32, width / 10));
  const balance = masked ? "••••" : peso(amount);
  return (
    <LinearGradient
      colors={c.hero}
      locations={[0.1, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={card.box}
    >
      <Svg pointerEvents="none" width={165} height={120} style={card.waves}>
        {waves(c)}
      </Svg>
      <View style={card.top}>
        <Text style={card.label}>{label}</Text>
        {action}
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          card.balance,
          { fontSize, lineHeight: Math.round(fontSize * 1.15) },
        ]}
      >
        {masked ? balance : balance.slice(0, -3)}
        {!masked && (
          <Text style={[card.cents, { fontSize: fontSize * 0.68 }]}>
            {balance.slice(-3)}
          </Text>
        )}
      </Text>
      {children}
    </LinearGradient>
  );
}
const card = StyleSheet.create({
  box: {
    paddingHorizontal: 21,
    paddingTop: 12,
    paddingBottom: 22,
    borderRadius: 24,
    overflow: "hidden",
    boxShadow: "0px 7px 15px #004b3614",
  },
  waves: { position: "absolute", right: -25, bottom: -2 },
  top: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  label: { color: "white", fontSize: 15, flexShrink: 1 },
  balance: {
    marginTop: 3,
    fontWeight: "600",
    color: "white",
    letterSpacing: -1.7,
    fontVariant: ["tabular-nums"],
  },
  cents: { color: "#cbebdc", letterSpacing: -0.8 },
});

export function ScreenHeader({
  title,
  onBack,
  disabled = false,
}: {
  title?: string;
  onBack: () => void;
  disabled?: boolean;
}) {
  const common = useCommon();
  return (
    <View style={common.header}>
      <Tap
        accessibilityLabel="Back"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onBack}
        hitSlop={6}
        style={[common.link, disabled && common.disabled]}
      >
        <Icon name="back" />
        <Text style={common.green}>Back</Text>
      </Tap>
      {title && (
        <Text accessibilityRole="header" style={common.screenTitle}>
          {title}
        </Text>
      )}
    </View>
  );
}
