import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { PIN_LENGTH, samePin, weakPin } from "../domain/pin";
import { useFeedback } from "./feedback";
import type { IconName } from "./icons";
import { useLayout } from "./layout";
import { motionReduced } from "./motion";
import Screen from "./Screen";
import { commonStyles, radius, type } from "./styles";
import { themed, useTheme } from "./theme";
import { Icon, Tap } from "./ui";

/**
 * A screen that takes one PIN. `onPin` returns what to say if it won’t do, or
 * nothing when it moves on.
 */
export function PinScreen({
  title,
  hint,
  notice,
  blockedUntil = 0,
  extra,
  onCancel,
  onPin,
}: {
  title: string;
  hint: string;
  notice?: ReactNode;
  blockedUntil?: number;
  /** Another way to answer, in the keypad’s corner. */
  extra?: { label: string; onPress: () => Promise<string | void> };
  onCancel: () => void;
  onPin: (pin: string) => Promise<string | void> | string | void;
}) {
  const s = usePinStyles();
  const { short } = useLayout();
  const [entry, setEntry] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const shake = useShake();
  const wait = useCountdown(blockedUntil);

  const answer = async (
    reply: () => Promise<string | void> | string | void,
  ) => {
    setBusy(true);
    const problem = await reply();
    setBusy(false);
    if (!problem) return;
    setEntry("");
    setErr(problem);
    shake.run();
  };

  return (
    <Screen title={title} onBack={onCancel}>
      <View style={[s.pinPage, short && s.pinPageShort]}>
        <View style={[s.center, s.pinIntro, short && { width: 300 }]}>
          <Text style={s.small}>{hint}</Text>
          {/* Above the keypad: the fourth digit moves straight to the next step. */}
          {notice}
          <Dots count={entry.length} shake={shake.value} />
          <Text style={[s.msg, s.error]} accessibilityLiveRegion="polite">
            {wait > 0 ? tooMany(wait) : err}
          </Text>
        </View>
        <Keypad
          disabled={busy || wait > 0}
          onDigit={(d) => {
            if (entry.length >= PIN_LENGTH) return;
            const next = entry + d;
            setEntry(next);
            setErr("");
            if (next.length === PIN_LENGTH) answer(() => onPin(next));
          }}
          onDelete={() => setEntry(entry.slice(0, -1))}
          extra={
            extra && {
              label: extra.label,
              onPress: () => answer(extra.onPress),
            }
          }
        />
      </View>
    </Screen>
  );
}

/** Asks for a new PIN twice. `onSave` may throw. */
export function NewPin({
  title,
  notice,
  onCancel,
  onSave,
}: {
  title: string;
  notice?: ReactNode;
  onCancel: () => void;
  onSave: (pin: string) => Promise<void>;
}) {
  const [first, setFirst] = useState("");
  if (!first)
    return (
      <PinScreen
        key="first"
        title={title}
        hint="Choose 4 digits you’ll remember"
        notice={notice}
        onCancel={onCancel}
        onPin={(pin) => {
          if (weakPin(pin))
            return "That PIN is easy to guess. Pick another one.";
          setFirst(pin);
        }}
      />
    );
  return (
    <PinScreen
      key="again"
      title="Confirm your PIN"
      hint="Enter it once more"
      onCancel={onCancel}
      onPin={async (pin) => {
        if (!samePin(pin, first)) return "PINs don’t match. Try again.";
        try {
          await onSave(pin);
        } catch {
          return "Couldn’t save to secure storage. Try again.";
        }
      }}
    />
  );
}

export const tooMany = (wait: number) =>
  `Too many tries. Try again in ${fmtWait(wait)}.`;

export function wrongPinMessage(r: { wait: number; triesLeft: number }) {
  if (r.wait > 0) return tooMany(r.wait);
  if (r.triesLeft <= 2)
    return `Wrong PIN. ${r.triesLeft} ${r.triesLeft === 1 ? "try" : "tries"} left before a short wait.`;
  return "Wrong PIN. Try again.";
}

function fmtWait(ms: number) {
  const sec = Math.ceil(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60),
    r = sec % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

export function useCountdown(untilMs: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (untilMs <= Date.now()) return;
    setNow(Date.now());
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= untilMs) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [untilMs]);
  return Math.max(0, untilMs - now);
}

/** Signals a wrong PIN: the dots shake, and the phone buzzes if allowed. */
export function useShake() {
  const { signal } = useFeedback();
  const value = useRef(new Animated.Value(0)).current;
  const run = () => {
    signal("wrong");
    if (motionReduced()) return;
    value.setValue(0);
    Animated.sequence(
      [-8, 8, -6, 6, 0].map((x) =>
        Animated.timing(value, {
          toValue: x,
          duration: 60,
          useNativeDriver: true,
        }),
      ),
    ).start();
  };
  return { value, run };
}

export function Dots({
  count,
  dark,
  shake,
}: {
  count: number;
  dark?: boolean;
  shake: Animated.Value;
}) {
  const c = useTheme().colors;
  const s = usePinStyles();
  const color = dark ? c.lime : c.green;
  return (
    <Animated.View
      style={[s.dots, { transform: [{ translateX: shake }] }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${count} of ${PIN_LENGTH} digits entered`}
    >
      {Array.from({ length: PIN_LENGTH }, (_, k) => (
        <View
          key={k}
          style={[
            s.dot,
            { borderColor: color },
            k < count && { backgroundColor: color },
          ]}
        />
      ))}
    </Animated.View>
  );
}

export function Keypad({
  dark,
  disabled,
  onDigit,
  onDelete,
  extra,
}: {
  dark?: boolean;
  disabled?: boolean;
  onDigit: (d: string) => void;
  onDelete: () => void;
  extra?: { label: string; onPress: () => void };
}) {
  const c = useTheme().colors;
  const s = usePinStyles();
  const { short } = useLayout();
  const size = [s.key, short && s.keyShort];
  const key = (d: string) => (
    <Tap
      press
      key={d}
      accessibilityLabel={d}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onDigit(d)}
      style={[size, dark ? s.keyDark : s.keyLight]}
    >
      <Text style={[s.keyText, dark && { color: c.onPrimary }]}>{d}</Text>
    </Tap>
  );
  const symbol = (icon: IconName, label: string, onPress: () => void) => (
    <Tap press accessibilityLabel={label} onPress={onPress} style={size}>
      <Icon name={icon} color={dark ? c.lime : c.green} size="lg" />
    </Tap>
  );
  return (
    <View style={s.keys}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(key)}
      {extra ? (
        symbol("face", `Unlock with ${extra.label}`, extra.onPress)
      ) : (
        <View style={size} />
      )}
      {key("0")}
      {symbol("erase", "Delete", onDelete)}
    </View>
  );
}

/* Shared with the lock screen. */
export const usePinStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    center: { alignItems: "center" },
    // On its side, a phone has no height for the keypad below the title.
    pinPage: {
      flexGrow: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 28,
    },
    pinPageShort: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-evenly",
      gap: 24,
    },
    pinIntro: { width: "100%" },
    small: common.hint,
    error: { color: c.error },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 14,
      marginTop: 16,
      marginBottom: 8,
    },
    dot: { width: 14, height: 14, borderRadius: radius.pill, borderWidth: 2 },
    msg: { minHeight: 20, fontSize: type.small, textAlign: "center" },
    keys: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      width: 3 * 64 + 2 * 22,
      columnGap: 22,
      rowGap: 12,
      marginTop: 14,
      marginBottom: 6,
    },
    key: {
      width: 64,
      height: 64,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    // Four rows have to fit beside the text when a phone is on its side.
    keyShort: { width: 54, height: 54 },
    keyLight: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.card,
    },
    keyDark: {
      backgroundColor: c.glass,
      borderWidth: 1,
      borderColor: c.glassLine,
    },
    keyText: { fontSize: type.title, fontWeight: "600", color: c.ink },
  });
});
