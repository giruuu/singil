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
import Svg, { Path } from "react-native-svg";
import { peso } from "../domain/money";
import { Icon } from "./icons";

export { Icon };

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

/** The visual part of a switch. Its parent handles the press and the label. */
export function Toggle({ on }: { on: boolean }) {
  const c = useTheme().colors;
  return (
    <View
      style={[toggle.track, { backgroundColor: on ? c.primary : c.control }]}
    >
      <View
        style={[
          toggle.knob,
          { backgroundColor: c.onPrimary },
          on && { transform: [{ translateX: 20 }] },
        ]}
      />
    </View>
  );
}
const toggle = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16, padding: 3 },
  knob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});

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
