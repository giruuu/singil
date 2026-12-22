import { useId, useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import { peso } from "../domain/money";
import { Icon, type IconName } from "./icons";
import { motionReduced } from "./motion";
import { useSpot, type SpotId } from "./spot";
import {
  commonStyles,
  radius,
  type,
  useCommon,
  type CommonStyles,
} from "./styles";
import { perPalette, themed, useTheme } from "./theme";

export { Icon };

type Style = StyleProp<ViewStyle>;
type TapProps = Omit<PressableProps, "style" | "children"> & {
  style?: Style;
  /** Lets the guided tour point here. */
  spot?: SpotId;
};

/** Anything that can be pressed. It always reacts the same way. */
export function Tap({
  style,
  press = false,
  spot,
  ...props
}: TapProps & {
  children?: ReactNode;
  /** Sinks a little, for controls that look raised. */
  press?: boolean;
}) {
  const s = useCommon();
  return (
    <Pressable
      ref={useSpot(spot)}
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [
        style,
        props.disabled && s.disabled,
        pressed && { opacity: 0.7 },
        pressed &&
          press &&
          !motionReduced() && { transform: [{ scale: 0.97 }] },
      ]}
    />
  );
}

type Tone = "primary" | "lime" | "outlined" | "danger" | "dangerOutlined";

/** The main action of a screen or card, and its alternatives. */
export function Button({
  label,
  icon,
  after,
  tone = "primary",
  style,
  ...props
}: TapProps & {
  label: string;
  icon?: IconName;
  /** An icon that follows the label, such as a chevron. */
  after?: IconName;
  tone?: Tone;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const [surface, color] = {
    primary: [null, c.onPrimary],
    lime: [{ backgroundColor: c.lime }, c.onLime],
    outlined: [s.outlined, c.green],
    danger: [{ backgroundColor: c.danger }, c.onPrimary],
    dangerOutlined: [s.outlined, c.dangerText],
  }[tone] as [ViewStyle | null, string];
  return (
    <Tap press {...props} style={[s.button, surface, style]}>
      {icon && <Icon name={icon} color={color} />}
      <Text style={[s.action, { color }]}>{label}</Text>
      {after && <Icon name={after} size="sm" color={color} />}
    </Tap>
  );
}

/** A quieter action. `tonal` gives it a soft pill, for headers and rows. */
export function TextButton({
  label,
  icon,
  after,
  tonal = false,
  color,
  style,
  ...props
}: TapProps & {
  label: string;
  icon?: IconName;
  after?: IconName;
  tonal?: boolean;
  color?: string;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const tint = color ?? c.green;
  return (
    <Tap press={tonal} {...props} style={[s.link, tonal && s.tonal, style]}>
      {icon && <Icon name={icon} size="sm" color={tint} />}
      <Text style={[s.action, { fontSize: type.small, color: tint }]}>
        {label}
      </Text>
      {after && <Icon name={after} size="sm" color={tint} />}
    </Tap>
  );
}

/** Title on the left, one action on the right; Back when there is one. */
export function ScreenHeader({
  title,
  onBack,
  disabled = false,
  leading,
  action,
}: {
  title: string;
  onBack?: () => void;
  disabled?: boolean;
  leading?: ReactNode;
  action?: ReactNode;
}) {
  const s = useCommon();
  return (
    <View style={s.header}>
      <View style={[s.inline, ui.headerTitle]}>
        {onBack && (
          <Tap
            press
            accessibilityLabel="Back"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onBack}
            hitSlop={6}
            style={s.round}
          >
            <Icon name="back" />
          </Tap>
        )}
        {leading}
        <Text accessibilityRole="header" style={s.title}>
          {title}
        </Text>
      </View>
      {action}
    </View>
  );
}

export function SectionHeading({
  title,
  action,
  style,
}: {
  title: string;
  action?: ReactNode;
  style?: Style;
}) {
  const s = useCommon();
  return (
    <View style={[s.line, ui.section, style]}>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {action}
    </View>
  );
}

/** The circle that leads rows, empty states and confirmations. */
export function IconCircle({
  name,
  tone = "tint",
  large = false,
}: {
  name: IconName;
  tone?: "tint" | "warm" | "lime";
  large?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const [backgroundColor, color] = {
    tint: [c.tint, c.green],
    warm: [c.warm, c.onWarm],
    lime: [c.lime, c.onLime],
  }[tone];
  return (
    <View style={[s.avatar, large && ui.large, { backgroundColor }]}>
      <Icon name={name} color={color} size={large ? "lg" : "md"} />
    </View>
  );
}

/** Utang goes up and is warm; bayad comes down and is green. */
export const EntryBadge = ({
  credit,
  onHero = false,
}: {
  credit: boolean;
  onHero?: boolean;
}) => (
  <IconCircle
    name={credit ? "up" : "down"}
    tone={credit ? "warm" : onHero ? "lime" : "tint"}
  />
);

/** Styles for row `index` of `count` so that together they form one card. */
export const slice = (s: CommonStyles, index: number, count: number) => [
  s.slice,
  index === 0 && s.sliceFirst,
  index === count - 1 && s.sliceLast,
];

/** One row of a card. Rows that open something end in a chevron. */
export function ListRow({
  icon,
  leading,
  title,
  text,
  note,
  trailing,
  chevron,
  index = 0,
  count = 1,
  style,
  onPress,
  ...props
}: TapProps & {
  icon?: IconName;
  leading?: ReactNode;
  title: string;
  text?: string;
  note?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  index?: number;
  count?: number;
}) {
  const s = useCommon();
  const box = [slice(s, index, count), style];
  const content = (
    <>
      {icon ? <IconCircle name={icon} /> : leading}
      <View style={s.flex}>
        <Text style={s.bold}>{title}</Text>
        {!!text && <Text style={s.hint}>{text}</Text>}
        {!!note && <Text style={s.hint}>{note}</Text>}
      </View>
      {trailing}
      {(chevron ?? !!onPress) && <Icon name="right" size="sm" />}
    </>
  );
  return onPress ? (
    <Tap onPress={onPress} {...props} style={box}>
      {content}
    </Tap>
  ) : (
    <View style={box}>{content}</View>
  );
}

/** A label with its value, for summaries. */
export function Detail({
  label,
  value,
  first = false,
  strong = false,
}: {
  label: string;
  value: string;
  first?: boolean;
  /** The line the others lead up to. */
  strong?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  return (
    <View
      style={[
        s.line,
        ui.detail,
        !first && { borderTopWidth: 1, borderColor: c.line },
      ]}
    >
      <Text style={strong ? s.bold : [s.copy, { color: c.muted }]}>
        {label}
      </Text>
      <Text style={[s.amount, ui.value, strong && { fontSize: type.heading }]}>
        {value}
      </Text>
    </View>
  );
}

/** Something worth knowing. Warm notices ask for attention. */
export function Notice({
  icon,
  title,
  text,
  warm = false,
  style,
  children,
}: {
  icon: IconName;
  title?: string;
  text: string;
  warm?: boolean;
  style?: Style;
  children?: ReactNode;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        ui.notice,
        { backgroundColor: c.tint, borderColor: c.tint },
        warm && { backgroundColor: c.notice, borderColor: c.noticeLine },
        style,
      ]}
    >
      <View style={ui.noticeRow}>
        <Icon name={icon} color={warm ? c.onWarm : c.green} />
        <View style={[s.flex, ui.noticeText]}>
          {title && (
            <Text accessibilityRole="header" style={s.bold}>
              {title}
            </Text>
          )}
          <Text style={[s.hint, { color: warm ? c.noticeText : c.ink }]}>
            {text}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** What a list shows before it has anything, and how to start. */
export function EmptyState({
  icon,
  text,
  children,
}: {
  icon: IconName;
  text: string;
  children?: ReactNode;
}) {
  const s = useCommon();
  return (
    <View style={[s.panel, ui.empty]}>
      <IconCircle name={icon} large />
      <Text style={[s.hint, s.center]}>{text}</Text>
      {children}
    </View>
  );
}

/** A text field with its label above and any problem below. */
export function Field({
  label,
  optional = false,
  error,
  prefix,
  style,
  onFocus,
  onBlur,
  ...input
}: Omit<TextInputProps, "accessibilityLabel"> & {
  label: string;
  optional?: boolean;
  error?: string;
  /** Sits inside the field, before what is typed. */
  prefix?: ReactNode;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const id = useId();
  const [active, setActive] = useState(false);
  return (
    <View style={ui.field}>
      <Text style={s.bold} nativeID={id}>
        {label}
        {optional && (
          <Text style={{ fontWeight: "400", color: c.muted }}> (optional)</Text>
        )}
      </Text>
      <View
        style={[s.field, s.inline, active && s.active, !!error && s.invalid]}
      >
        {prefix}
        <TextInput
          {...input}
          accessibilityLabel={optional ? label + ", optional" : label}
          accessibilityLabelledBy={id}
          placeholderTextColor={c.muted}
          onFocus={(event) => {
            setActive(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setActive(false);
            onBlur?.(event);
          }}
          style={[s.input, ui.input, style]}
        />
      </View>
      <View accessibilityLiveRegion="polite">
        {!!error && <Text style={s.error}>{error}</Text>}
      </View>
    </View>
  );
}

/** The visual part of a switch. Its parent handles the press and the label. */
export function Toggle({ on }: { on: boolean }) {
  const c = useTheme().colors;
  return (
    <View style={[ui.track, { backgroundColor: on ? c.primary : c.control }]}>
      <View
        style={[
          ui.knob,
          { backgroundColor: c.onPrimary, boxShadow: c.shadow.button },
          on && { transform: [{ translateX: 20 }] },
        ]}
      />
    </View>
  );
}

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

/** The deep green card that carries a screen’s main point. */
export function HeroCard({
  style,
  children,
}: {
  style?: Style;
  children: ReactNode;
}) {
  const s = useHero();
  const c = useTheme().colors;
  return (
    <LinearGradient
      colors={c.hero}
      locations={[0.1, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[s.box, style]}
    >
      <Svg pointerEvents="none" width={165} height={120} style={s.waves}>
        {waves(c)}
      </Svg>
      {children}
    </LinearGradient>
  );
}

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
  const s = useHero();
  const { width } = useWindowDimensions();
  const fontSize = Math.min(40, Math.max(32, width / 10));
  const balance = masked ? "••••" : peso(amount);
  return (
    <HeroCard>
      <View style={s.top}>
        <Text style={s.label}>{label}</Text>
        {action}
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          s.balance,
          { fontSize, lineHeight: Math.round(fontSize * 1.15) },
        ]}
      >
        {masked ? balance : balance.slice(0, -3)}
        {!masked && (
          <Text style={[s.cents, { fontSize: fontSize * 0.68 }]}>
            {balance.slice(-3)}
          </Text>
        )}
      </Text>
      {children}
    </HeroCard>
  );
}

const useHero = themed((c) =>
  StyleSheet.create({
    box: {
      ...commonStyles(c).panel,
      borderWidth: 0,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 20,
      overflow: "hidden",
      boxShadow: c.shadow.hero,
    },
    waves: { position: "absolute", right: -25, bottom: -2 },
    top: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    label: { color: c.onPrimary, fontSize: type.body, flexShrink: 1 },
    balance: {
      marginTop: 3,
      fontWeight: "600",
      color: c.onPrimary,
      letterSpacing: -1.7,
      fontVariant: ["tabular-nums"],
    },
    cents: { color: c.heroText, letterSpacing: -0.8 },
  }),
);

const ui = StyleSheet.create({
  headerTitle: {
    gap: 12,
    minHeight: 44,
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: "100%",
  },
  section: { marginTop: 24, marginBottom: 12 },
  large: { width: 56, height: 56 },
  detail: { minHeight: 48, paddingVertical: 10 },
  value: { marginLeft: "auto", flexShrink: 1, textAlign: "right" },
  notice: { borderRadius: radius.lg, borderWidth: 1, padding: 16, gap: 12 },
  noticeRow: { flexDirection: "row", gap: 12 },
  noticeText: { gap: 2, justifyContent: "center" },
  empty: { alignItems: "center", gap: 12, paddingVertical: 24 },
  field: { gap: 8, marginBottom: 16 },
  // Without this, browsers keep a text field at its default width.
  input: { flex: 1, minWidth: 0 },
  track: { width: 52, height: 32, borderRadius: radius.pill, padding: 3 },
  knob: { width: 26, height: 26, borderRadius: radius.pill },
});
