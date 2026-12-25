import { useId, useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { Icon, type IconName } from "./icons";
import { useLayout } from "./layout";
import { motionReduced } from "./motion";
import { useSpot, type SpotId } from "./spot";
import { radius, type, useCommon, type CommonStyles } from "./styles";
import { useTheme } from "./theme";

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

type Tone =
  "primary" | "lime" | "paper" | "outlined" | "danger" | "dangerOutlined";

/** The main action of a screen or card, and its alternatives. */
export function Button({
  label,
  icon,
  after,
  tone = "primary",
  grow = false,
  style,
  ...props
}: TapProps & {
  label: string;
  icon?: IconName;
  /** An icon that follows the label, such as a chevron. */
  after?: IconName;
  tone?: Tone;
  /** In a footer: shares the row equally when buttons sit side by side. */
  grow?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const { rail } = useLayout();
  const [surface, color] = {
    primary: [null, c.onPrimary],
    // These two belong on brand surfaces.
    lime: [{ backgroundColor: c.lime }, c.onLime],
    paper: [{ backgroundColor: c.paper }, c.onPaper],
    outlined: [s.outlined, c.green],
    danger: [{ backgroundColor: c.danger }, c.onPrimary],
    dangerOutlined: [s.outlined, c.dangerText],
  }[tone] as [ViewStyle | null, string];
  return (
    <Tap
      press
      {...props}
      style={[s.button, surface, grow && rail && s.flex, style]}
    >
      {icon && <Icon name={icon} color={color} />}
      <Text style={[s.action, { color }]}>{label}</Text>
      {after && <Trailing name={after} color={color} />}
    </Tap>
  );
}

/** A chevron drawn flush: its symbol has empty space on the right. */
const Trailing = ({ name, color }: { name: IconName; color?: string }) => (
  <View style={ui.trailing}>
    <Icon name={name} size="sm" color={color} />
  </View>
);

/** A quieter action. `tonal` gives it a soft pill, for rows and cards. */
export function TextButton({
  label,
  icon,
  after,
  tonal = false,
  onHero = false,
  color,
  style,
  ...props
}: TapProps & {
  label: string;
  icon?: IconName;
  after?: IconName;
  tonal?: boolean;
  /** A frosted pill, for the green bar. */
  onHero?: boolean;
  color?: string;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const tint = color ?? (onHero ? c.onPrimary : c.green);
  return (
    <Tap
      press={tonal || onHero}
      {...props}
      style={[
        s.link,
        (tonal || onHero) && s.tonal,
        onHero && {
          backgroundColor: c.glass,
          borderWidth: 1,
          borderColor: c.glassLine,
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} size="sm" color={tint} />}
      <Text style={[s.action, { fontSize: type.small, color: tint }]}>
        {label}
      </Text>
      {after && <Trailing name={after} color={tint} />}
    </Tap>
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
  const c = useTheme().colors;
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
      {(chevron ?? !!onPress) && <Trailing name="right" color={c.muted} />}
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

/** Two numbers that belong together, in equal halves of a card. */
export function Stats({
  items,
}: {
  items: {
    icon: IconName;
    label: string;
    value: string;
    color?: string;
    /** Colors the number too, not only the icon. */
    strong?: boolean;
  }[];
}) {
  const s = useCommon();
  const c = useTheme().colors;
  return (
    <View style={[s.panel, ui.stats]}>
      {items.map(({ icon, label, value, color, strong }, i) => (
        <View
          key={label}
          style={[
            ui.stat,
            i > 0 && { borderLeftWidth: 1, borderLeftColor: c.line },
          ]}
        >
          <View style={[s.inline, { maxWidth: "100%" }]}>
            <Icon name={icon} size="sm" color={color} />
            <Text style={[s.hint, { flexShrink: 1 }]}>{label}</Text>
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[s.amount, ui.statValue, strong && { color }]}
          >
            {value}
          </Text>
        </View>
      ))}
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

const ui = StyleSheet.create({
  trailing: { marginRight: -5 },
  stats: { flexDirection: "row", paddingHorizontal: 0 },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 12,
  },
  statValue: { fontSize: type.heading, textAlign: "center" },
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
