/**
 * Singil v0.2 app lock (design/Singil-v0.2.html, "Security").
 *
 * - The user picks their own 4-digit PIN (no demo values). It is kept only in
 *   the platform secure store (iOS Keychain / Android Keystore-backed storage)
 *   with "this device only" accessibility, so it is never backed up or synced.
 * - Wrong PINs are counted in the secure store too, so restarting the app does
 *   not reset the cooldown.
 * - Biometrics (Face ID / Touch ID / fingerprint) are opt-in, need a successful
 *   scan to switch on, and the PIN always works as the fallback.
 * - Turning the lock off needs the PIN (or a biometric scan).
 * - The app locks on start, when it goes to the background, and on "Lock now".
 *   The ledger stays mounted under an opaque cover, so in-progress work (for
 *   example a document picker result) is not lost; it is just hidden and made
 *   non-interactive until the user unlocks.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  AppState,
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { SvgXml } from "react-native-svg";
import * as LocalAuthentication from "expo-local-authentication";
import { Icon, ScreenHeader } from "./ui";
import { commonStyles } from "./styles";
import { themed, useTheme } from "./theme";
import { useLayout } from "./layout";

import { KEY, type SecurityStorage } from "../application/security";
import {
  cooldownFor,
  samePin,
  weakPin,
  PIN_LENGTH,
  FREE_TRIES,
} from "../domain/pin";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export type SecurityStatus =
  | "loading" // reading the secure store; content is covered
  | "unavailable" // no secure store on this platform (e.g. web)
  | "error" // secure store failed; content stays covered
  | "off" // no PIN set
  | "locked"
  | "unlocked";

type Check =
  { ok: true } | { ok: false; wait: number; triesLeft: number; error?: string };

type Biometry = {
  available: boolean; // hardware present and something enrolled
  label: string; // "Face ID", "Touch ID", "Fingerprint", ...
};

export type SecurityValue = {
  status: SecurityStatus;
  /** True while the lock screen or privacy cover hides the app. */
  covered: boolean;
  /** Short label for settings rows: "Off", "PIN on", "PIN + Face ID". */
  summary: string;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  biometry: Biometry;
  /** Epoch ms until which PIN entry is blocked (0 when not cooling down). */
  cooldownUntil: number;
  /** Lock immediately ("Lock now"). No-op when no PIN is set. */
  lock: () => void;
  /* used by SecurityScreen */
  setPin: (pin: string) => Promise<void>;
  checkPin: (pin: string) => Promise<Check>;
  scan: (prompt: string) => Promise<boolean>;
  setBiometric: (on: boolean) => Promise<boolean>;
  disable: () => Promise<void>;
};

const SecurityContext = createContext<SecurityValue | null>(null);

export function useSecurity(): SecurityValue {
  const v = useContext(SecurityContext);
  if (!v) throw new Error("useSecurity must be used inside <SecurityProvider>");
  return v;
}

/**
 * Android hardware Back for screens under the lock. Ignored while covered, so a
 * screen that subscribes after the lock appears cannot act on a hidden Back.
 */
export function useBackHandler(handler: () => void, enabled = true) {
  const { covered } = useSecurity();
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = covered ? () => {} : handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      latest.current();
      return true;
    });
    return () => sub.remove();
  }, [enabled]);
}

function biometryLabel(types: LocalAuthentication.AuthenticationType[]) {
  const T = LocalAuthentication.AuthenticationType;
  const ios = Platform.OS === "ios";
  if (types.includes(T.FACIAL_RECOGNITION))
    return ios ? "Face ID" : "Face unlock";
  if (types.includes(T.FINGERPRINT)) return ios ? "Touch ID" : "Fingerprint";
  if (types.includes(T.IRIS)) return "Iris unlock";
  return "Biometrics";
}

export function SecurityProvider({
  children,
  storage,
}: {
  children: ReactNode;
  storage: SecurityStorage;
}) {
  const s = useStyles();
  const { available, firstLaunchOfInstall, read, write, wipe } = storage;
  const [status, setStatus] = useState<SecurityStatus>("loading");
  const [pinEnabled, setPinEnabled] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometry, setBiometry] = useState<Biometry>({
    available: false,
    label: "Biometrics",
  });
  const [cooldownUntil, setCooldownUntil] = useState(0);
  // iOS app-switcher snapshot cover (AppState "inactive").
  const [shield, setShield] = useState(false);

  const pinRef = useRef(false);
  const fails = useRef(0);
  const until = useRef(0);
  const authBusy = useRef(false);
  const backgroundedDuringAuth = useRef(false);
  const checking = useRef(false);
  // Offer biometrics automatically after start/background locks, not "Lock now".
  const autoPrompt = useRef(false);

  const refreshBiometry = useCallback(async () => {
    try {
      const [hw, enrolled, types] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        LocalAuthentication.supportedAuthenticationTypesAsync(),
      ]);
      const next = { available: hw && enrolled, label: biometryLabel(types) };
      setBiometry(next);
      return next;
    } catch {
      const next = { available: false, label: "Biometrics" };
      setBiometry(next);
      return next;
    }
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      if (!(await available())) {
        pinRef.current = false;
        setPinEnabled(false);
        setStatus("unavailable");
        return;
      }
      let fresh = false;
      try {
        fresh = await firstLaunchOfInstall();
      } catch {
        fresh = false; // never wipe a PIN on an uncertain answer
      }
      if (fresh) await Promise.all(Object.values(KEY).map(wipe));
      const [pin, bio, f, u] = await Promise.all([
        read(KEY.pin),
        read(KEY.bio),
        read(KEY.fails),
        read(KEY.until),
      ]);
      const has = !!pin && pin.length === PIN_LENGTH;
      fails.current = Number(f) || 0;
      until.current = Number(u) || 0;
      setCooldownUntil(until.current > Date.now() ? until.current : 0);
      pinRef.current = has;
      setPinEnabled(has);
      const bioInfo = await refreshBiometry();
      setBiometricEnabled(has && bio === "1" && bioInfo.available);
      autoPrompt.current = has;
      setStatus(has ? "locked" : "off");
    } catch {
      // Fail closed: if a PIN might exist we cannot prove otherwise.
      setStatus("error");
    }
  }, [refreshBiometry]);

  useEffect(() => {
    load();
  }, [load]);

  const lockNow = useCallback((auto: boolean) => {
    if (!pinRef.current) return;
    Keyboard.dismiss();
    autoPrompt.current = auto;
    setStatus("locked");
  }, []);

  // Lock when the app leaves the foreground; hide the iOS app-switcher snapshot.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        setShield(false);
        if (pinRef.current) refreshBiometry();
        return;
      }
      if (!pinRef.current) return;
      if (authBusy.current) {
        // System biometric sheets can briefly move the app out of "active".
        if (next === "background") {
          backgroundedDuringAuth.current = true;
          setShield(true);
          lockNow(false);
        }
        return;
      }
      setShield(true);
      if (next === "background") lockNow(true);
    });
    return () => sub.remove();
  }, [lockNow, refreshBiometry]);

  const covered =
    status === "loading" || status === "error" || status === "locked" || shield;

  // Keep Android Back from leaving the app while covered.
  useEffect(() => {
    if (!covered) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [covered]);

  const scan = useCallback(
    async (prompt: string) => {
      if (authBusy.current) return false;
      authBusy.current = true;
      backgroundedDuringAuth.current = false;
      try {
        const r = await LocalAuthentication.authenticateAsync({
          promptMessage: prompt,
          cancelLabel: "Use PIN",
          disableDeviceFallback: true, // PIN fallback is Singil's own PIN
          fallbackLabel: "",
        });
        return r.success;
      } catch {
        return false;
      } finally {
        authBusy.current = false;
        if (
          backgroundedDuringAuth.current &&
          AppState.currentState !== "active"
        ) {
          backgroundedDuringAuth.current = false;
          lockNow(true);
        }
      }
    },
    [lockNow],
  );

  const checkPin = useCallback(async (entry: string): Promise<Check> => {
    const now = Date.now();
    if (until.current > now)
      return { ok: false, wait: until.current - now, triesLeft: 0 };
    if (checking.current)
      return { ok: false, wait: 0, triesLeft: FREE_TRIES - fails.current };
    checking.current = true;
    try {
      // Count the attempt before comparing, so killing the app mid-check
      // cannot be used to skip the counter.
      const f = fails.current + 1;
      const wait = cooldownFor(f);
      const u = wait ? now + wait : 0;
      await Promise.all([
        write(KEY.fails, String(f)),
        write(KEY.until, String(u)),
      ]);
      const stored = await read(KEY.pin);
      if (stored && samePin(stored, entry)) {
        fails.current = 0;
        until.current = 0;
        setCooldownUntil(0);
        await Promise.all([wipe(KEY.fails), wipe(KEY.until)]);
        return { ok: true };
      }
      fails.current = f;
      until.current = u;
      setCooldownUntil(u);
      return { ok: false, wait, triesLeft: Math.max(0, FREE_TRIES - f) };
    } catch {
      return {
        ok: false,
        wait: 0,
        triesLeft: Math.max(0, FREE_TRIES - fails.current),
        error: "Couldn’t check your PIN. Try again.",
      };
    } finally {
      checking.current = false;
    }
  }, []);

  const unlock = useCallback(() => {
    autoPrompt.current = false;
    setShield(false);
    setStatus("unlocked");
  }, []);

  const setPin = useCallback(async (pin: string) => {
    if (!/^\d{4}$/.test(pin)) throw new Error("PIN must be 4 digits");
    await write(KEY.pin, pin);
    await Promise.all([wipe(KEY.fails), wipe(KEY.until), wipe(KEY.bio)]);
    fails.current = 0;
    until.current = 0;
    setCooldownUntil(0);
    setBiometricEnabled(false);
    pinRef.current = true;
    setPinEnabled(true);
    setStatus("unlocked");
  }, []);

  const setBiometric = useCallback(
    async (on: boolean) => {
      if (!on) {
        await wipe(KEY.bio);
        setBiometricEnabled(false);
        return true;
      }
      if (!pinRef.current) return false;
      const info = await refreshBiometry();
      if (!info.available) return false;
      if (!(await scan(`Turn on ${info.label} for Singil`))) return false;
      await write(KEY.bio, "1");
      setBiometricEnabled(true);
      return true;
    },
    [refreshBiometry, scan],
  );

  const disable = useCallback(async () => {
    await Promise.all(Object.values(KEY).map(wipe));
    pinRef.current = false;
    fails.current = 0;
    until.current = 0;
    setCooldownUntil(0);
    setPinEnabled(false);
    setBiometricEnabled(false);
    setStatus("off");
  }, []);

  const summary = !pinEnabled
    ? "Off"
    : biometricEnabled
      ? `PIN + ${biometry.label}`
      : "PIN on";

  const value = useMemo<SecurityValue>(
    () => ({
      status,
      covered,
      summary,
      pinEnabled,
      biometricEnabled,
      biometry,
      cooldownUntil,
      lock: () => lockNow(false),
      setPin,
      checkPin,
      scan,
      setBiometric,
      disable,
    }),
    [
      status,
      covered,
      summary,
      pinEnabled,
      biometricEnabled,
      biometry,
      cooldownUntil,
      lockNow,
      setPin,
      checkPin,
      scan,
      setBiometric,
      disable,
    ],
  );

  return (
    <SafeAreaProvider>
      <SecurityContext.Provider value={value}>
        <View style={s.fill}>
          <View
            style={s.fill}
            pointerEvents={covered ? "none" : "auto"}
            accessibilityElementsHidden={covered}
            importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
          >
            {children}
          </View>
          {covered && (
            <LockOverlay
              mode={
                status === "locked"
                  ? "lock"
                  : status === "error"
                    ? "error"
                    : "blank"
              }
              autoPrompt={autoPrompt}
              onUnlock={unlock}
              onRetry={load}
            />
          )}
        </View>
      </SecurityContext.Provider>
    </SafeAreaProvider>
  );
}

/* ------------------------------------------------------------------ */
/* Lock screen                                                         */
/* ------------------------------------------------------------------ */

function LockOverlay({
  mode,
  autoPrompt,
  onUnlock,
  onRetry,
}: {
  mode: "lock" | "error" | "blank";
  autoPrompt: RefObject<boolean>;
  onUnlock: () => void;
  onRetry: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  const { short } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <LinearGradient
        colors={c.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={[
          s.fill,
          {
            paddingTop: insets.top + (short ? 8 : 36),
            paddingBottom: insets.bottom + (short ? 8 : 20),
            paddingLeft: insets.left + 20,
            paddingRight: insets.right + 20,
          },
        ]}
      >
        {mode === "lock" && (
          <LockPad autoPrompt={autoPrompt} onUnlock={onUnlock} />
        )}
        {mode === "error" && (
          <View style={[s.center, { flex: 1, justifyContent: "center" }]}>
            <BrandTile />
            <Text style={[s.h1, s.onDark]}>Singil is locked</Text>
            <Text style={[s.small, s.onDarkSoft, s.centerText]}>
              Couldn’t read the lock settings from this device’s secure storage.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={({ pressed }) => [
                s.primary,
                { backgroundColor: c.lime, marginTop: 22 },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={[s.primaryText, { color: c.onLime }]}>
                Try again
              </Text>
            </Pressable>
          </View>
        )}
        {mode === "blank" && (
          <View style={[s.center, { flex: 1, justifyContent: "center" }]}>
            <BrandTile />
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

function BrandTile() {
  const c = useTheme().colors;
  const s = useStyles();
  return (
    <View style={s.brand}>
      <Icon name="receipt" color={c.onLime} size={26} />
    </View>
  );
}

function LockPad({
  autoPrompt,
  onUnlock,
}: {
  autoPrompt: RefObject<boolean>;
  onUnlock: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  const { short } = useLayout();
  const { biometricEnabled, biometry, checkPin, scan, cooldownUntil } =
    useSecurity();
  const [entry, setEntry] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const wait = useCountdown(cooldownUntil);
  const shake = useShake();
  const canBio = biometricEnabled && biometry.available;

  const tryBio = useCallback(async () => {
    setMsg("");
    if (await scan("Unlock Singil")) onUnlock();
  }, [scan, onUnlock]);

  // Offer biometrics once per start/background lock, when the app is active.
  useEffect(() => {
    if (!canBio || !autoPrompt.current) return;
    const go = () => {
      if (!autoPrompt.current || AppState.currentState !== "active") return;
      autoPrompt.current = false;
      tryBio();
    };
    go();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") go();
    });
    return () => sub.remove();
  }, [canBio, autoPrompt, tryBio]);

  const submit = async (pin: string) => {
    setBusy(true);
    const r = await checkPin(pin);
    setBusy(false);
    setEntry("");
    if (r.ok) return onUnlock();
    shake.run();
    setMsg(r.error ?? wrongPinMessage(r));
  };

  return (
    <ScrollView
      style={s.fill}
      contentContainerStyle={[s.pinPage, short && s.pinPageShort]}
    >
      <View style={s.center}>
        <BrandTile />
        <Text style={[s.h1, s.onDark]} accessibilityRole="header">
          Singil is locked
        </Text>
        <Text style={[s.small, s.onDarkSoft]}>Enter your PIN to continue</Text>
        <Dots count={entry.length} dark shake={shake.value} />
        <Text style={[s.msg, s.onDarkSoft]} accessibilityLiveRegion="polite">
          {wait > 0 ? `Too many tries. Try again in ${fmtWait(wait)}.` : msg}
        </Text>
      </View>
      <View style={s.center}>
        <Keypad
          dark
          disabled={busy || wait > 0}
          onDigit={(d) => {
            if (entry.length >= PIN_LENGTH) return;
            const next = entry + d;
            setEntry(next);
            setMsg("");
            if (next.length === PIN_LENGTH) submit(next);
          }}
          onDelete={() => setEntry(entry.slice(0, -1))}
          extra={
            canBio ? { label: biometry.label, onPress: tryBio } : undefined
          }
        />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              "Forgot your PIN?",
              "Singil can’t reset your PIN. If you can’t remember it, the only way back in is to uninstall and reinstall Singil, then restore a backup file.\n\nUninstalling erases the records on this phone. Without a backup file, they can’t be recovered.",
            )
          }
          style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
        >
          <Text style={[s.green, { color: c.lime }]}>Forgot PIN?</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function wrongPinMessage(r: { wait: number; triesLeft: number }) {
  if (r.wait > 0) return `Too many tries. Try again in ${fmtWait(r.wait)}.`;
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

function useCountdown(untilMs: number) {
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

function useShake() {
  const value = useRef(new Animated.Value(0)).current;
  const run = () => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) return;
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
      })
      .catch(() => {});
  };
  return { value, run };
}

/* ------------------------------------------------------------------ */
/* Shared pin pad pieces                                               */
/* ------------------------------------------------------------------ */

function Dots({
  count,
  dark,
  shake,
}: {
  count: number;
  dark?: boolean;
  shake: Animated.Value;
}) {
  const c = useTheme().colors;
  const s = useStyles();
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

function Keypad({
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
  const s = useStyles();
  const key = (d: string) => (
    <Pressable
      key={d}
      accessibilityRole="button"
      accessibilityLabel={d}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onDigit(d)}
      style={({ pressed }) => [
        s.key,
        dark ? s.keyDark : s.keyLight,
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={[s.keyText, dark && { color: c.onPrimary }]}>{d}</Text>
    </Pressable>
  );
  const plain = (label: string, onPress: () => void, a11y = label) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={({ pressed }) => [s.key, s.wideKey, pressed && { opacity: 0.6 }]}
    >
      <Text
        style={[s.plainKey, { color: dark ? c.lime : c.green }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={s.keys}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(key)}
      {extra ? (
        plain(extra.label, extra.onPress, `Unlock with ${extra.label}`)
      ) : (
        <View style={s.key} />
      )}
      {key("0")}
      {plain("Delete", onDelete)}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Settings screen                                                     */
/* ------------------------------------------------------------------ */

const lockSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>';
const faceSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9 16q3 2 6 0"/></svg>';
function Glyph({ xml }: { xml: string }) {
  const c = useTheme().colors;
  return <SvgXml xml={xml} width={22} height={22} color={c.green} />;
}

type Step =
  | { name: "home" }
  | { name: "setup" }
  | { name: "confirm"; first: string }
  | { name: "verify" } // authenticate before turning the lock off
  | { name: "offerBio" }
  | { name: "done"; title: string; text: string; next: "home" | "offerBio" };

export function SecurityScreen({
  onBack,
  onBackup,
}: {
  onBack: () => void;
  onBackup: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  const sec = useSecurity();
  const [step, setStep] = useState<Step>({ name: "home" });

  // Hardware Back inside a sub-step returns to the Security overview.
  const home = () => setStep({ name: "home" });
  useBackHandler(home, step.name !== "home");

  if (
    step.name === "setup" ||
    step.name === "confirm" ||
    step.name === "verify"
  )
    return (
      <PinStep
        key={step.name}
        step={step}
        onCancel={home}
        onNext={setStep}
        onBackup={onBackup}
      />
    );

  if (step.name === "offerBio") return <OfferBio onDone={setStep} />;

  if (step.name === "done")
    return (
      <ScrollView contentContainerStyle={s.body}>
        <View style={[s.center, { marginTop: 40 }]}>
          <View style={s.iconTile}>
            <Icon name="check" />
          </View>
          <Text style={s.h1} accessibilityRole="header">
            {step.title}
          </Text>
          <Text style={[s.small, s.centerText]}>{step.text}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setStep(
              step.next === "home" ? { name: "home" } : { name: "offerBio" },
            )
          }
          style={({ pressed }) => [
            s.primary,
            { marginTop: 26 },
            pressed && { opacity: 0.6 },
          ]}
        >
          <Text style={s.primaryText}>
            {step.next === "offerBio" ? "Continue" : "Done"}
          </Text>
        </Pressable>
      </ScrollView>
    );

  const unavailable = sec.status === "unavailable";
  const bioBlocked = !sec.pinEnabled || !sec.biometry.available;
  return (
    <ScrollView contentContainerStyle={s.body}>
      <ScreenHeader title="Security" onBack={onBack} />

      <View style={[s.center, { marginTop: 10, marginBottom: 20 }]}>
        <View style={s.iconTile}>
          <Glyph xml={lockSvg} />
        </View>
        <Text style={s.h2}>App lock</Text>
        <Text style={[s.small, s.centerText]}>
          Keep balances private when you hand over your phone.
        </Text>
        <View
          style={[s.badge, !sec.pinEnabled && s.badgeOff, { marginTop: 10 }]}
        >
          <Text style={[s.badgeText, !sec.pinEnabled && s.badgeTextOff]}>
            {unavailable ? "Not available" : sec.summary}
          </Text>
        </View>
      </View>

      <View style={s.card}>
        <Glyph xml={lockSvg} />
        <View style={s.fill}>
          <Text style={s.cardTitle}>App PIN</Text>
          <Text style={s.small}>
            {unavailable
              ? "This device has no secure storage for a PIN"
              : sec.pinEnabled
                ? "4-digit PIN is set"
                : "Ask for a PIN when Singil opens"}
          </Text>
        </View>
        {!unavailable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              sec.pinEnabled ? "Turn off app PIN" : "Set up app PIN"
            }
            onPress={() =>
              setStep(sec.pinEnabled ? { name: "verify" } : { name: "setup" })
            }
            style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
          >
            <Text style={s.green}>
              {sec.pinEnabled ? "Turn off" : "Set up"}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={s.card}>
        <Glyph xml={faceSvg} />
        <View style={s.fill}>
          <Text style={s.cardTitle}>{sec.biometry.label}</Text>
          <Text style={s.small}>
            {!sec.pinEnabled
              ? "Set up a PIN first"
              : !sec.biometry.available
                ? "Not set up on this device"
                : "Unlock faster, PIN stays as backup"}
          </Text>
        </View>
        <Switch
          label={sec.biometry.label}
          value={sec.biometricEnabled}
          disabled={bioBlocked}
          onPress={async () => {
            if (sec.biometricEnabled) return sec.setBiometric(false);
            const ok = await sec.setBiometric(true);
            if (ok)
              setStep({
                name: "done",
                title: `${sec.biometry.label} is on`,
                text: "You can still unlock with your PIN.",
                next: "home",
              });
          }}
        />
      </View>

      {sec.pinEnabled && (
        <Pressable
          accessibilityRole="button"
          onPress={sec.lock}
          style={({ pressed }) => [
            s.primary,
            { marginTop: 6 },
            pressed && { opacity: 0.6 },
          ]}
        >
          <SvgXml xml={lockSvg} width={22} height={22} color={c.onPrimary} />
          <Text style={s.primaryText}>Lock now</Text>
        </Pressable>
      )}

      <Text style={s.note}>
        Your PIN is kept only in this device’s secure storage and is never sent
        anywhere. Singil can’t recover a forgotten PIN.
      </Text>
    </ScrollView>
  );
}

function Switch({
  label,
  value,
  disabled,
  onPress,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        s.toggle,
        value && { backgroundColor: c.primary },
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.4 },
      ]}
    >
      <View style={[s.knob, value && { transform: [{ translateX: 20 }] }]} />
    </Pressable>
  );
}

function PinStep({
  step,
  onCancel,
  onNext,
  onBackup,
}: {
  step: Extract<Step, { name: "setup" | "confirm" | "verify" }>;
  onCancel: () => void;
  onNext: (s: Step) => void;
  onBackup: () => void;
}) {
  const s = useStyles();
  const { short } = useLayout();
  const sec = useSecurity();
  const [entry, setEntry] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const shake = useShake();
  const wait = useCountdown(step.name === "verify" ? sec.cooldownUntil : 0);

  const titles = {
    setup: ["Create a PIN", "Choose 4 digits you’ll remember"],
    confirm: ["Confirm your PIN", "Enter it once more"],
    verify: ["Enter your PIN", "To turn off app lock"],
  } as const;
  const [title, hint] = titles[step.name];

  const fail = (message: string) => {
    setEntry("");
    setErr(message);
    shake.run();
  };

  const turnedOff = () =>
    onNext({
      name: "done",
      title: "App lock is off",
      text: "Singil will open without a PIN.",
      next: "home",
    });

  const submit = async (pin: string) => {
    if (step.name === "setup") {
      if (weakPin(pin))
        return fail("That PIN is easy to guess. Pick another one.");
      return onNext({ name: "confirm", first: pin });
    }
    setBusy(true);
    try {
      if (step.name === "confirm") {
        if (!samePin(pin, step.first))
          return fail("PINs don’t match. Try again.");
        await sec.setPin(pin);
        return onNext({
          name: "done",
          title: "PIN is on",
          text: "Singil will ask for it when it opens.",
          next: sec.biometry.available ? "offerBio" : "home",
        });
      }
      const r = await sec.checkPin(pin);
      if (!r.ok) return fail(r.error ?? wrongPinMessage(r));
      await sec.disable();
      turnedOff();
    } catch {
      fail("Couldn’t save to secure storage. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const canBio =
    step.name === "verify" && sec.biometricEnabled && sec.biometry.available;

  return (
    <ScrollView contentContainerStyle={s.body}>
      <ScreenHeader onBack={onCancel} />
      <View style={[s.pinPage, short && s.pinPageShort]}>
        <View style={[s.center, s.pinIntro, short && { width: 300 }]}>
          {step.name !== "setup" && (
            <View style={s.iconTile}>
              <Glyph xml={lockSvg} />
            </View>
          )}
          <Text
            style={[s.h1, step.name === "setup" && { marginTop: 0 }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
          <Text style={s.small}>{hint}</Text>
          {/* Above the keypad: the fourth digit moves straight to the next step. */}
          {step.name === "setup" && (
            <View style={s.warning}>
              <Text style={s.warningText}>
                Singil can’t recover a forgotten PIN. Reinstalling erases your
                records.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={onBackup}
                style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
              >
                <Text style={s.green}>Back up first</Text>
              </Pressable>
            </View>
          )}
          <Dots count={entry.length} shake={shake.value} />
          <Text style={[s.msg, s.error]} accessibilityLiveRegion="polite">
            {wait > 0 ? `Too many tries. Try again in ${fmtWait(wait)}.` : err}
          </Text>
        </View>
        <Keypad
          disabled={busy || wait > 0}
          onDigit={(d) => {
            if (entry.length >= PIN_LENGTH) return;
            const next = entry + d;
            setEntry(next);
            setErr("");
            if (next.length === PIN_LENGTH) submit(next);
          }}
          onDelete={() => setEntry(entry.slice(0, -1))}
          extra={
            canBio
              ? {
                  label: sec.biometry.label,
                  onPress: async () => {
                    if (!(await sec.scan("Turn off app lock"))) return;
                    try {
                      await sec.disable();
                      turnedOff();
                    } catch {
                      fail("Couldn’t update secure storage. Try again.");
                    }
                  },
                }
              : undefined
          }
        />
      </View>
    </ScrollView>
  );
}

function OfferBio({ onDone }: { onDone: (s: Step) => void }) {
  const s = useStyles();
  const sec = useSecurity();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const label = sec.biometry.label;
  return (
    <ScrollView contentContainerStyle={s.body}>
      <View style={[s.center, { marginTop: 40 }]}>
        <View style={s.iconTile}>
          <Glyph xml={faceSvg} />
        </View>
        <Text style={s.h1} accessibilityRole="header">
          Use {label}?
        </Text>
        <Text style={[s.small, s.centerText]}>
          Unlock Singil faster. Your PIN still works anytime.
        </Text>
        <Text style={[s.msg, s.error]} accessibilityLiveRegion="polite">
          {err}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          setErr("");
          try {
            if (await sec.setBiometric(true))
              return onDone({
                name: "done",
                title: `${label} is on`,
                text: "You can still unlock with your PIN.",
                next: "home",
              });
            setErr(`${label} didn’t turn on. You can try again later.`);
          } catch {
            setErr(`${label} didn’t turn on. You can try again later.`);
          } finally {
            setBusy(false);
          }
        }}
        style={({ pressed }) => [
          s.primary,
          busy && { opacity: 0.6 },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text style={s.primaryText}>Turn on {label}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => onDone({ name: "home" })}
        style={({ pressed }) => [
          s.link,
          { alignSelf: "center", marginTop: 8 },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text style={s.green}>Not now</Text>
      </Pressable>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    fill: { flex: 1 },
    body: common.body,
    center: { alignItems: "center" },
    // On its side, a phone has no height for the keypad below the title.
    pinPage: { flexGrow: 1, alignItems: "center" },
    pinPageShort: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-evenly",
      gap: 24,
    },
    pinIntro: { width: "100%" },
    centerText: { textAlign: "center" },
    link: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      minWidth: 44,
      paddingVertical: 8,
    },
    green: { color: c.green, fontWeight: "700", fontSize: 15 },
    h1: {
      fontSize: 26,
      fontWeight: "800",
      color: c.ink,
      marginTop: 12,
      marginBottom: 4,
      textAlign: "center",
    },
    h2: { fontSize: 20, fontWeight: "800", color: c.ink, marginTop: 10 },
    small: { fontSize: 13, color: c.muted, marginTop: 2 },
    onDark: { color: c.onPrimary },
    onDarkSoft: { color: c.heroText },
    error: { color: c.error },
    iconTile: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: c.tint,
      alignItems: "center",
      justifyContent: "center",
    },
    brand: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: c.lime,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: c.tint,
    },
    badgeOff: { backgroundColor: c.warm },
    badgeText: { fontSize: 12, fontWeight: "700", color: c.green },
    badgeTextOff: { color: c.onWarm },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 18,
      backgroundColor: c.surface,
      marginBottom: 10,
    },
    cardTitle: { fontWeight: "700", fontSize: 15, color: c.ink },
    toggle: {
      width: 52,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.control,
      padding: 3,
    },
    knob: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: c.onPrimary,
      shadowColor: "#000",
      shadowOpacity: 0.2,
      shadowRadius: 2,
      shadowOffset: { width: 0, height: 1 },
      elevation: 2,
    },
    primary: common.button,
    primaryText: common.white,
    note: {
      fontSize: 13,
      lineHeight: 19,
      color: c.muted,
      textAlign: "center",
      backgroundColor: c.tint,
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 10,
      marginTop: 14,
      overflow: "hidden",
    },
    warning: {
      alignSelf: "stretch",
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 8,
      marginBottom: -10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.warm,
    },
    warningText: { flex: 1, fontSize: 13, color: c.onWarm, paddingVertical: 6 },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 14,
      marginTop: 22,
      marginBottom: 8,
    },
    dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
    msg: { minHeight: 20, fontSize: 13, textAlign: "center" },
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
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    keyLight: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
    },
    keyDark: {
      backgroundColor: "rgba(255,255,255,0.10)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.15)",
    },
    keyText: { fontSize: 24, fontWeight: "600", color: c.ink },
    // Borrows half of each gap, so "Fingerprint" fits on one line.
    wideKey: { width: 84, marginHorizontal: -10 },
    plainKey: { fontSize: 14, fontWeight: "600", textAlign: "center" },
  });
});
