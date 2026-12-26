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
 * - Each PIN comes with a recovery code to keep on paper. It is the only way to
 *   replace a forgotten PIN: the phone’s own passcode is often shared, so it
 *   never opens Singil.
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
  Alert,
  AppState,
  BackHandler,
  Keyboard,
  Platform,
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
import * as LocalAuthentication from "expo-local-authentication";
import {
  Button,
  Icon,
  IconCircle,
  ListRow,
  Notice,
  Tap,
  TextButton,
  Toggle,
} from "./ui";
import { commonStyles, radius, type } from "./styles";
import { themed, useTheme } from "./theme";
import { useLayout } from "./layout";
import {
  Dots,
  Keypad,
  NewPin,
  PinScreen,
  tooMany,
  useCountdown,
  usePinStyles,
  useShake,
  wrongPinMessage,
} from "./PinPad";
import { EnterCode, ShowCode } from "./RecoveryCode";
import Screen, { Frame, Outcome } from "./Screen";

import {
  createRecovery,
  KEY,
  type CodeCheck,
  type Recovery,
  type SecurityStorage,
} from "../application/security";
import { cooldownFor, samePin, PIN_LENGTH, FREE_TRIES } from "../domain/pin";
import { shortDate } from "./dates";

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
  /** Saves the PIN and returns its new recovery code. */
  setPin: (pin: string) => Promise<string>;
  checkPin: (pin: string) => Promise<Check>;
  scan: (prompt: string) => Promise<boolean>;
  setBiometric: (on: boolean) => Promise<boolean>;
  disable: () => Promise<void>;
  recovery: Recovery;
  checkCode: (code: string) => Promise<CodeCheck>;
  /** Replaces the PIN after a right code. The app stays locked. */
  resetPin: (pin: string) => Promise<string>;
  newCode: () => Promise<string>;
  confirmCode: () => Promise<void>;
};

const NO_RECOVERY: Recovery = {
  exists: false,
  written: false,
  resetAt: 0,
  until: 0,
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
  const [recovery, setRecovery] = useState(NO_RECOVERY);
  const codes = useMemo(() => createRecovery(storage), [storage]);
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
      const [pin, bio, f, u, code] = await Promise.all([
        read(KEY.pin),
        read(KEY.bio),
        read(KEY.fails),
        read(KEY.until),
        codes.state(),
      ]);
      setRecovery(code);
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

  const savePin = useCallback(
    async (pin: string, reset: boolean) => {
      const { code, resetAt } = await codes.savePin(pin, { reset });
      fails.current = 0;
      until.current = 0;
      setCooldownUntil(0);
      setBiometricEnabled(false);
      setRecovery({ exists: true, written: false, resetAt, until: 0 });
      pinRef.current = true;
      setPinEnabled(true);
      return code;
    },
    [codes],
  );

  const setPin = useCallback(
    async (pin: string) => {
      const code = await savePin(pin, false);
      setStatus("unlocked");
      return code;
    },
    [savePin],
  );

  const resetPin = useCallback((pin: string) => savePin(pin, true), [savePin]);

  const checkCode = useCallback(
    async (typed: string) => {
      const result = await codes.checkCode(typed);
      const wait = result.ok ? 0 : result.wait;
      setRecovery((r) => ({ ...r, until: wait ? Date.now() + wait : 0 }));
      return result;
    },
    [codes],
  );

  const newCode = useCallback(async () => {
    const code = await codes.replaceCode();
    setRecovery((r) => ({ ...r, exists: true, written: false, until: 0 }));
    return code;
  }, [codes]);

  const confirmCode = useCallback(async () => {
    await codes.confirmWritten();
    setRecovery((r) => ({ ...r, written: true }));
  }, [codes]);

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
    setRecovery(NO_RECOVERY);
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
      recovery,
      checkCode,
      resetPin,
      newCode,
      confirmCode,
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
      recovery,
      checkCode,
      resetPin,
      newCode,
      confirmCode,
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
              shield={shield}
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
  shield,
  onUnlock,
  onRetry,
}: {
  mode: "lock" | "error" | "blank";
  shield: boolean;
  autoPrompt: RefObject<boolean>;
  onUnlock: () => void;
  onRetry: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  const { short } = useLayout();
  const insets = useSafeAreaInsets();
  const [resetting, setResetting] = useState(false);
  if (mode === "lock" && resetting)
    return (
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        <ResetPin onCancel={() => setResetting(false)} onDone={onUnlock} />
        {/* Keeps a code out of the app switcher’s picture. */}
        {shield && (
          <LinearGradient
            colors={c.hero}
            style={[StyleSheet.absoluteFill, s.center, s.middle]}
          >
            <BrandTile />
          </LinearGradient>
        )}
      </View>
    );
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
          <LockPad
            autoPrompt={autoPrompt}
            onUnlock={onUnlock}
            onForgot={() => setResetting(true)}
          />
        )}
        {mode === "error" && (
          <View style={[s.fill, s.center, s.middle]}>
            <BrandTile />
            <Text style={[s.h1, s.onDark]}>Singil is locked</Text>
            <Text style={[s.small, s.onDarkSoft, s.centerText]}>
              Couldn’t read the lock settings from this device’s secure storage.
            </Text>
            <Button
              label="Try again"
              tone="lime"
              onPress={onRetry}
              style={{ marginTop: 20 }}
            />
          </View>
        )}
        {mode === "blank" && (
          <View style={[s.fill, s.center, s.middle]}>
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
      <Icon name="receipt" color={c.onLime} size="lg" />
    </View>
  );
}

/** Forgot PIN: a right code, then a new PIN, then the code that replaces it. */
function ResetPin({
  onCancel,
  onDone,
}: {
  onCancel: () => void;
  onDone: () => void;
}) {
  const { recovery, checkCode, resetPin, confirmCode } = useSecurity();
  const [step, setStep] = useState<"code" | "pin" | { code: string }>("code");
  const cancel = useRef(onCancel);
  useLayoutEffect(() => {
    cancel.current = onCancel;
  });
  useEffect(() => {
    // Subscribed last, so it is asked before the lock’s own handler.
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      cancel.current();
      return true;
    });
    // Whoever picks the phone up next has to start again.
    const away = AppState.addEventListener("change", (state) => {
      if (state === "background") cancel.current();
    });
    return () => {
      back.remove();
      away.remove();
    };
  }, []);

  return (
    <Frame>
      {step === "code" ? (
        <EnterCode
          blockedUntil={recovery.until}
          onCancel={onCancel}
          onLost={() => explainReinstall("Without your code, ")}
          onCheck={checkCode}
          onRight={() => setStep("pin")}
        />
      ) : step === "pin" ? (
        <NewPin
          title="Create a new PIN"
          onCancel={onCancel}
          onSave={async (pin) => setStep({ code: await resetPin(pin) })}
        />
      ) : (
        <ShowCode
          code={step.code}
          replaced
          onWritten={async () => {
            await confirmCode();
            onDone();
          }}
        />
      )}
    </Frame>
  );
}

const explainReinstall = (why: string) =>
  Alert.alert(
    "Forgot your PIN?",
    `${why}Singil can’t reset your PIN. If you can’t remember it, the only way back in is to uninstall and reinstall Singil, then restore a backup file.\n\nUninstalling erases the records on this phone. Without a backup file, they can’t be recovered.`,
  );

const RESET_NOTE_DAYS = 7;

function LockPad({
  autoPrompt,
  onUnlock,
  onForgot,
}: {
  autoPrompt: RefObject<boolean>;
  onUnlock: () => void;
  onForgot: () => void;
}) {
  const c = useTheme().colors;
  const s = useStyles();
  const pad = usePinStyles();
  const { short } = useLayout();
  const {
    biometricEnabled,
    biometry,
    checkPin,
    scan,
    cooldownUntil,
    recovery,
  } = useSecurity();
  const resetLately =
    Date.now() - recovery.resetAt < RESET_NOTE_DAYS * 24 * 60 * 60_000;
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
      contentContainerStyle={[pad.pinPage, short && pad.pinPageShort]}
    >
      <View style={s.center}>
        <BrandTile />
        <Text style={[s.h1, s.onDark]} accessibilityRole="header">
          Singil is locked
        </Text>
        <Text style={[s.small, s.onDarkSoft]}>Enter your PIN to continue</Text>
        {/* Tells the owner why their usual PIN stopped working. */}
        {resetLately && (
          <Text style={[s.small, s.onDarkSoft, s.centerText]}>
            PIN reset with the recovery code on{" "}
            {shortDate(recovery.resetAt, new Date())}
          </Text>
        )}
        <Dots count={entry.length} dark shake={shake.value} />
        <Text style={[s.msg, s.onDarkSoft]} accessibilityLiveRegion="polite">
          {wait > 0 ? tooMany(wait) : msg}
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
        <TextButton
          label="Forgot PIN?"
          color={c.lime}
          onPress={() =>
            recovery.exists
              ? onForgot()
              : explainReinstall("This PIN has no recovery code, so ")
          }
        />
      </View>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Settings screen                                                     */
/* ------------------------------------------------------------------ */

type Step =
  | { name: "home" }
  | { name: "setup" }
  | { name: "verify"; to: "turnOff" | "newCode" }
  | { name: "code"; code: string; replaced: boolean; newPin: boolean }
  | { name: "offerBio" }
  | { name: "done"; title: string; text: string; next: "home" | "offerBio" };

export function SecurityScreen({
  onBack,
  onBackup,
}: {
  onBack: () => void;
  onBackup: () => void;
}) {
  const s = useStyles();
  const sec = useSecurity();
  const [step, setStep] = useState<Step>({ name: "home" });

  // Hardware Back inside a sub-step returns to the Security overview.
  const home = () => setStep({ name: "home" });
  useBackHandler(home, step.name !== "home");

  if (step.name === "setup")
    return (
      <NewPin
        title="Create a PIN"
        notice={
          <Notice
            warm
            icon="lock"
            text="You’ll get a recovery code next. If you lose both the PIN and the code, reinstalling erases your records."
            style={s.warning}
          >
            <TextButton
              label="Back up first"
              onPress={onBackup}
              style={s.backUp}
            />
          </Notice>
        }
        onCancel={home}
        onSave={async (pin) =>
          setStep({
            name: "code",
            code: await sec.setPin(pin),
            replaced: false,
            newPin: true,
          })
        }
      />
    );

  if (step.name === "verify") {
    const turnOff = step.to === "turnOff";
    const go = async () => {
      if (!turnOff)
        return setStep({
          name: "code",
          code: await sec.newCode(),
          replaced: sec.recovery.exists,
          newPin: false,
        });
      await sec.disable();
      setStep({
        name: "done",
        title: "App lock is off",
        text: "Singil will open without a PIN.",
        next: "home",
      });
    };
    const failed = () => "Couldn’t save to secure storage. Try again.";
    return (
      <PinScreen
        title="Enter your PIN"
        hint={turnOff ? "To turn off app lock" : "To get a new recovery code"}
        blockedUntil={sec.cooldownUntil}
        onCancel={home}
        onPin={async (pin) => {
          const r = await sec.checkPin(pin);
          if (!r.ok) return r.error ?? wrongPinMessage(r);
          return go().catch(failed);
        }}
        extra={
          sec.biometricEnabled && sec.biometry.available
            ? {
                label: sec.biometry.label,
                onPress: async () => {
                  const prompt = turnOff
                    ? "Turn off app lock"
                    : "Get a new recovery code";
                  if (await sec.scan(prompt)) return go().catch(failed);
                },
              }
            : undefined
        }
      />
    );
  }

  if (step.name === "code")
    return (
      <ShowCode
        code={step.code}
        replaced={step.replaced}
        onWritten={async () => {
          await sec.confirmCode();
          setStep(
            step.newPin
              ? {
                  name: "done",
                  title: "PIN is on",
                  text: "Singil will ask for it when it opens.",
                  next: sec.biometry.available ? "offerBio" : "home",
                }
              : { name: "home" },
          );
        }}
      />
    );

  if (step.name === "offerBio") return <OfferBio onDone={setStep} />;

  if (step.name === "done")
    return (
      <Screen
        hero={<Outcome icon="check" title={step.title} text={step.text} />}
        footer={
          <Button
            grow
            label={step.next === "offerBio" ? "Continue" : "Done"}
            onPress={() =>
              setStep(
                step.next === "home" ? { name: "home" } : { name: "offerBio" },
              )
            }
          />
        }
      />
    );

  const unavailable = sec.status === "unavailable";
  const rows = sec.pinEnabled ? 3 : 2;
  const { recovery } = sec;
  const bioBlocked = !sec.pinEnabled || !sec.biometry.available;
  return (
    <Screen
      title="Security"
      onBack={onBack}
      hero={
        <View style={s.status}>
          <IconCircle name="lock" tone="lime" />
          <View style={s.fill}>
            <View style={s.statusTitle}>
              <Text style={[s.heading, s.onDark]}>App lock</Text>
              <View style={[s.badge, !sec.pinEnabled && s.badgeOff]}>
                <Text style={[s.badgeText, !sec.pinEnabled && s.badgeTextOff]}>
                  {unavailable ? "Not available" : sec.summary}
                </Text>
              </View>
            </View>
            <Text style={[s.small, s.onDarkSoft]}>
              Keep balances private when you hand over your phone.
            </Text>
          </View>
        </View>
      }
      footer={
        sec.pinEnabled && (
          <Button grow label="Lock now" icon="lock" onPress={sec.lock} />
        )
      }
    >
      <ListRow
        icon="lock"
        title="App PIN"
        text={
          unavailable
            ? "This device has no secure storage for a PIN"
            : sec.pinEnabled
              ? "4-digit PIN is set"
              : "Ask for a PIN when Singil opens"
        }
        index={0}
        count={rows}
        trailing={
          !unavailable && (
            <TextButton
              tonal
              label={sec.pinEnabled ? "Turn off" : "Set up"}
              accessibilityLabel={
                sec.pinEnabled ? "Turn off app PIN" : "Set up app PIN"
              }
              onPress={() =>
                setStep(
                  sec.pinEnabled
                    ? { name: "verify", to: "turnOff" }
                    : { name: "setup" },
                )
              }
            />
          )
        }
      />
      <ListRow
        icon="face"
        title={sec.biometry.label}
        text={
          !sec.pinEnabled
            ? "Set up a PIN first"
            : !sec.biometry.available
              ? "Not set up on this device"
              : "Unlock faster, PIN stays as backup"
        }
        index={1}
        count={rows}
        trailing={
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
        }
      />

      {sec.pinEnabled && (
        <ListRow
          icon="key"
          title="Recovery code"
          text={
            recovery.written
              ? "Opens Singil if you forget your PIN"
              : recovery.exists
                ? "Not confirmed as written down. Get a new one"
                : "None yet. You need one if you forget your PIN"
          }
          note={
            recovery.resetAt
              ? `Last used ${shortDate(recovery.resetAt, new Date())}`
              : undefined
          }
          index={2}
          count={rows}
          trailing={
            <TextButton
              tonal
              label={recovery.written ? "Replace" : "Get code"}
              accessibilityLabel={
                recovery.written ? "Replace recovery code" : "Get recovery code"
              }
              onPress={() => setStep({ name: "verify", to: "newCode" })}
            />
          }
        />
      )}

      <Notice
        icon="lock"
        text="Your PIN and recovery code are kept only in this device’s secure storage and are never sent anywhere. Singil can’t look them up for you."
        style={{ marginTop: 16 }}
      />
    </Screen>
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
  return (
    <Tap
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
    >
      <Toggle on={value} />
    </Tap>
  );
}

function OfferBio({ onDone }: { onDone: (s: Step) => void }) {
  const s = useStyles();
  const sec = useSecurity();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const label = sec.biometry.label;
  async function turnOn() {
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
  }
  return (
    <Screen
      hero={
        <Outcome
          icon="face"
          title={`Use ${label}?`}
          text="Unlock Singil faster. Your PIN still works anytime."
        />
      }
      footer={
        <>
          <Button
            grow
            label={`Turn on ${label}`}
            disabled={busy}
            onPress={turnOn}
          />
          <Button
            grow
            label="Not now"
            tone="outlined"
            onPress={() => onDone({ name: "home" })}
          />
        </>
      }
    >
      <Text style={[s.msg, s.error]} accessibilityLiveRegion="polite">
        {err}
      </Text>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    fill: { flex: 1 },
    center: { alignItems: "center" },
    middle: { justifyContent: "center" },
    centerText: { textAlign: "center" },
    h1: {
      ...common.title,
      marginTop: 12,
      marginBottom: 4,
      textAlign: "center",
    },
    heading: common.heading,
    small: common.hint,
    onDark: { color: c.onPrimary },
    onDarkSoft: { color: c.heroText },
    error: { color: c.error },
    brand: {
      width: 56,
      height: 56,
      borderRadius: radius.md,
      backgroundColor: c.lime,
      boxShadow: c.shadow.button,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: c.tint,
    },
    badgeOff: { backgroundColor: c.warm },
    badgeText: { fontSize: type.caption, fontWeight: "700", color: c.green },
    badgeTextOff: { color: c.onWarm },
    // Starts where the warning’s text does, after its icon.
    backUp: { alignSelf: "flex-start", marginLeft: 36, marginVertical: -8 },
    warning: { alignSelf: "stretch", marginTop: 8, padding: 12, gap: 0 },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    statusTitle: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
      marginBottom: 2,
    },
    msg: { minHeight: 20, fontSize: type.small, textAlign: "center" },
  });
});
