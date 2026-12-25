import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Animated,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { peso } from "../domain/money";
import { useLayout } from "./layout";
import { Appear, Rise } from "./motion";
import { commonStyles, radius, type, useCommon } from "./styles";
import { perPalette, themed, useTheme } from "./theme";
import { Icon, IconCircle, Tap } from "./ui";
import type { IconName } from "./icons";

/** Holds a screen and its tabs, clear of notches and the keyboard. */
export function Frame({
  tabs,
  children,
}: {
  tabs?: ReactNode;
  children: ReactNode;
}) {
  const s = useCommon();
  const { rail } = useLayout();
  const insets = useSafeAreaInsets();
  // Keys keep a half-typed entry when turning the phone moves the tabs.
  const parts = [
    // Phones no longer shrink the app for the keyboard, on either system.
    <KeyboardAvoidingView key="content" style={s.flex} behavior="padding">
      {children}
    </KeyboardAvoidingView>,
    <Fragment key="tabs">{tabs}</Fragment>,
  ];
  return (
    <View
      style={[
        s.page,
        { paddingLeft: insets.left, paddingRight: insets.right },
        rail && { flexDirection: "row" },
      ]}
    >
      {rail ? parts.reverse() : parts}
    </View>
  );
}

/**
 * The one layout every screen uses. The title, Back and the screen’s action
 * stay on a green bar. `hero` carries the main point below it, and `children`
 * lie on a sheet that slides over the green. Forms put the button they lead
 * to in `footer`, so it’s always in the same place.
 */
export default function Screen({
  title,
  onBack,
  disabled = false,
  leading,
  action,
  pinned,
  hero,
  footer,
  footnote,
  wide = false,
  scrollRef,
  list,
  children,
}: {
  title?: string;
  onBack?: () => void;
  disabled?: boolean;
  /** Stands where Back would be, on screens without it. */
  leading?: ReactNode;
  action?: ReactNode;
  /** Stays under the title while the rest scrolls. */
  pinned?: ReactNode;
  hero?: ReactNode;
  footer?: ReactNode;
  /** One line above the footer’s buttons. */
  footnote?: ReactNode;
  /** Uses the whole width, for screens with two columns. */
  wide?: boolean;
  scrollRef?: React.ComponentProps<typeof ScrollView>["ref"];
  /** Draws a long list below the given top. Its rows go in an `Inset`. */
  list?: (top: ReactElement) => ReactNode;
  children?: ReactNode;
}) {
  const s = useStyles();
  const common = useCommon();
  const c = useTheme().colors;
  const insets = useSafeAreaInsets();
  const width = wide && s.wide;
  const top = (
    <>
      {/* Pulling the page down shows more green, not a gap. */}
      <View style={s.above} />
      {hero ? (
        <LinearGradient colors={c.hero} style={s.hero}>
          <Svg pointerEvents="none" width={220} height={90} style={s.waves}>
            {waves(c)}
          </Svg>
          <Appear style={[s.inner, width]}>{hero}</Appear>
        </LinearGradient>
      ) : (
        <View style={s.behind} />
      )}
      <View style={[s.sheet, !list && { flexGrow: 1 }]}>
        <Rise
          style={[
            s.inner,
            width,
            list
              ? { paddingBottom: 0 }
              : {
                  flexGrow: 1,
                  paddingBottom: 32 + (footer ? 0 : insets.bottom),
                },
            s.sheetInner,
          ]}
        >
          {children}
        </Rise>
      </View>
    </>
  );
  return (
    <View style={common.page}>
      <View style={[s.bar, { paddingTop: insets.top + 10 }]}>
        {(!!title || !!pinned) && (
          <View style={[s.inner, width, { gap: 12 }]}>
            {!!title && (
              <View style={s.titleRow}>
                <View style={s.titleGroup}>
                  {onBack ? (
                    <Tap
                      press
                      accessibilityLabel="Back"
                      accessibilityState={{ disabled }}
                      disabled={disabled}
                      onPress={onBack}
                      hitSlop={6}
                      style={[common.round, s.glass]}
                    >
                      <Icon name="back" color={c.onPrimary} />
                    </Tap>
                  ) : (
                    leading
                  )}
                  <Text accessibilityRole="header" style={s.title}>
                    {title}
                  </Text>
                </View>
                {action}
              </View>
            )}
            {pinned}
          </View>
        )}
      </View>
      {list ? (
        list(top)
      ) : (
        <ScrollView
          ref={scrollRef}
          style={common.flex}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          {top}
        </ScrollView>
      )}
      {footer && <Footer note={footnote}>{footer}</Footer>}
    </View>
  );
}

let touchedAt = 0;
/**
 * Forms lead to one another with this button in the same place, so the second
 * half of a double tap must not press whatever comes next.
 */
function Footer({ note, children }: { note?: ReactNode; children: ReactNode }) {
  const s = useStyles();
  const common = useCommon();
  const { rail } = useLayout();
  const { bottom } = useSafeAreaInsets();
  const [ready, setReady] = useState(() => Date.now() - touchedAt >= 400);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, [ready]);
  return (
    <View
      pointerEvents={ready ? "auto" : "none"}
      // Only takes note of the touch; the buttons still get it.
      onStartShouldSetResponderCapture={() => {
        touchedAt = Date.now();
        return false;
      }}
      style={[common.footer, { paddingBottom: 12 + bottom }]}
    >
      <View style={s.footerInner}>
        {note}
        <View style={[s.buttons, rail && s.buttonsWide]}>{children}</View>
      </View>
    </View>
  );
}

/** Lines a list’s rows up with everything else on the screen. */
export function Inset({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <View style={s.inner}>{children}</View>;
}

/** The number a screen is about. */
export function Figure({
  label,
  amount,
  masked = false,
  side,
  children,
}: {
  label: string;
  amount: number;
  masked?: boolean;
  /** Sits at the end, level with the middle. */
  side?: ReactNode;
  children?: ReactNode;
}) {
  const s = useStyles();
  const common = useCommon();
  const { width } = useWindowDimensions();
  const fontSize = Math.min(40, Math.max(32, width / 10));
  const value = masked ? "••••" : peso(amount);
  return (
    <View style={s.figure}>
      <View style={[common.flex, { gap: 2 }]}>
        <Text style={s.label}>{label}</Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            s.value,
            { fontSize, lineHeight: Math.round(fontSize * 1.2) },
          ]}
        >
          {masked ? value : value.slice(0, -3)}
          {!masked && (
            <Text style={[s.cents, { fontSize: fontSize * 0.68 }]}>
              {value.slice(-3)}
            </Text>
          )}
        </Text>
        {children}
      </View>
      {side}
    </View>
  );
}

/** Puts a figure and its buttons side by side when there is room. */
export function HeroRow({ children }: { children: ReactNode }) {
  const { columns } = useLayout();
  return (
    <View
      style={
        columns
          ? { flexDirection: "row", alignItems: "center", gap: 28 }
          : { gap: 16 }
      }
    >
      {children}
    </View>
  );
}

/** How something ended, or a question that stands alone. */
export function Outcome({
  icon,
  title,
  text,
  amount,
}: {
  icon: IconName;
  title: string;
  text?: string;
  amount?: string;
}) {
  const s = useStyles();
  const common = useCommon();
  return (
    <View key={title} style={s.outcome}>
      <Appear pop style={{ marginBottom: 12 }}>
        <Ripple />
        <IconCircle name={icon} tone="lime" large />
      </Appear>
      <Text accessibilityRole="header" style={[s.title, common.center]}>
        {title}
      </Text>
      {!!amount && <Text style={s.outcomeAmount}>{amount}</Text>}
      {!!text && <Text style={[s.soft, common.center]}>{text}</Text>}
    </View>
  );
}

/** One ring that spreads from the icon and fades. */
function Ripple() {
  const s = useStyles();
  const value = useRef(new Animated.Value(0)).current;
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    });
    animation.start(() => setSeen(true));
    return () => animation.stop();
  }, [value]);
  if (seen) return null;
  const between = (from: number, to: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.ripple,
        { opacity: between(0.7, 0), transform: [{ scale: between(1, 2.2) }] },
      ]}
    />
  );
}

const waves = perPalette((c) =>
  Array.from({ length: 18 }, (_, j) => (
    <Path
      key={j}
      d={`M ${j * 6} 100 Q 95 ${94 + j} 142 ${52 + j * 2} T 250 ${8 + j * 4}`}
      fill="none"
      stroke={c.wave}
      opacity={0.26}
    />
  )),
);

// The sheet covers this much of the green, so its corners show it.
const OVERLAP = 24;
const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    inner: {
      width: "100%",
      maxWidth: 580,
      alignSelf: "center",
      paddingHorizontal: 20,
    },
    wide: { maxWidth: 1080 },
    bar: { backgroundColor: c.hero[0], paddingBottom: 10 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 44,
      // The action moves below a title that leaves it no room.
      flexWrap: "wrap",
      justifyContent: "flex-end",
    },
    titleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flexGrow: 1,
      flexShrink: 1,
      maxWidth: "100%",
    },
    title: { ...common.title, color: c.onPrimary, flexGrow: 1 },
    glass: {
      backgroundColor: c.glass,
      borderColor: c.glassLine,
      boxShadow: "none",
    },
    above: {
      position: "absolute",
      left: 0,
      right: 0,
      top: -600,
      height: 600,
      backgroundColor: c.hero[0],
    },
    hero: { paddingTop: 6, paddingBottom: OVERLAP + 20, overflow: "hidden" },
    behind: { height: OVERLAP, backgroundColor: c.hero[0] },
    waves: { position: "absolute", right: -30, bottom: 0 },
    sheet: {
      marginTop: -OVERLAP,
      minHeight: OVERLAP,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: c.bg,
    },
    sheetInner: { paddingTop: 20 },
    footerInner: { width: "100%", maxWidth: 540, gap: 8 },
    buttons: { gap: 10 },
    buttonsWide: { flexDirection: "row-reverse" },
    figure: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flexGrow: 1,
    },
    label: { color: c.heroText, fontSize: type.body },
    value: {
      fontWeight: "600",
      color: c.onPrimary,
      letterSpacing: -1.7,
      fontVariant: ["tabular-nums"],
    },
    cents: { color: c.heroText, letterSpacing: -0.8 },
    soft: { ...common.hint, color: c.heroText },
    outcome: { alignItems: "center", gap: 4, paddingVertical: 16 },
    outcomeAmount: {
      ...common.amount,
      color: c.onPrimary,
      fontSize: type.display,
      lineHeight: 36,
    },
    ripple: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      borderRadius: radius.pill,
      borderWidth: 2,
      borderColor: c.lime,
    },
  });
});
