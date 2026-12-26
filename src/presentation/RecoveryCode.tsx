import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { CodeCheck } from "../application/security";
import { cleanCode, CODE_LENGTH, showCode } from "../domain/recovery";
import { tooMany, useCountdown, useShake } from "./PinPad";
import Screen from "./Screen";
import { commonStyles, type } from "./styles";
import { themed } from "./theme";
import { Button, Field, ListRow, Notice, TextButton } from "./ui";

/** Shows a new code, the only time it can be seen. */
export function ShowCode({
  code,
  replaced,
  onWritten,
}: {
  code: string;
  /** An older code just stopped working. */
  replaced: boolean;
  onWritten: () => Promise<void>;
}) {
  const s = useStyles();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Screen
      title="Your recovery code"
      hero={
        <View style={s.hero}>
          <Text
            selectable
            // Letter by letter, so it can be written down by ear.
            accessibilityLabel={code.split("").join(" ")}
            adjustsFontSizeToFit
            numberOfLines={1}
            style={s.code}
          >
            {showCode(code)}
          </Text>
          <Text style={s.soft}>
            Write it on paper now. It’s shown only once.
          </Text>
        </View>
      }
      footnote={
        !!err && (
          <Text accessibilityLiveRegion="polite" style={s.error}>
            {err}
          </Text>
        )
      }
      footer={
        <Button
          grow
          label="I wrote it down"
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setErr("");
            try {
              await onWritten();
            } catch {
              setErr("Couldn’t save to secure storage. Try again.");
              setBusy(false);
            }
          }}
        />
      }
    >
      {replaced && (
        <Notice
          warm
          icon="key"
          text="Your old code no longer works. Throw it away."
          style={{ marginBottom: 16 }}
        />
      )}
      <ListRow
        icon="key"
        title="Use it if you forget your PIN"
        text="Tap Forgot PIN? on the lock screen. You’ll choose a new PIN and get a new code."
        index={0}
        count={3}
      />
      <ListRow
        icon="hidden"
        title="Keep it away from your phone"
        text="Anyone with this code and your phone can open Singil."
        index={1}
        count={3}
      />
      <ListRow
        icon="backup"
        title="Keep making backups"
        text="The code can’t bring back records from a lost or reset phone."
        index={2}
        count={3}
      />
    </Screen>
  );
}

export function EnterCode({
  blockedUntil,
  onCancel,
  onLost,
  onCheck,
  onRight,
}: {
  blockedUntil: number;
  onCancel: () => void;
  onLost: () => void;
  onCheck: (typed: string) => Promise<CodeCheck>;
  onRight: () => void;
}) {
  const s = useStyles();
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const { run: signalWrong } = useShake();
  const wait = useCountdown(blockedUntil);
  const ready = cleanCode(typed).length === CODE_LENGTH && !busy && !wait;

  const check = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const result = await onCheck(typed);
      if (result.ok) return onRight();
      signalWrong();
      setErr(
        "That code isn’t right. Codes never use the letters I and O or the numbers 0 and 1.",
      );
    } catch {
      setErr("Couldn’t check your code. Try again.");
    }
    setBusy(false);
  };

  return (
    <Screen
      title="Forgot your PIN?"
      onBack={onCancel}
      footer={
        <Button grow label="Continue" disabled={!ready} onPress={check} />
      }
    >
      <Text style={s.intro}>
        Enter the recovery code you wrote down when you set your PIN. Your
        records stay as they are.
      </Text>
      <Field
        label="Recovery code"
        placeholder="XXXX-XXXX"
        value={typed}
        onChangeText={(value) => {
          setTyped(value);
          setErr("");
        }}
        error={wait ? tooMany(wait) : err}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect={false}
        spellCheck={false}
        // Keeps the code out of the keyboard’s suggestions on Android.
        importantForAutofill="no"
        returnKeyType="done"
        onSubmitEditing={check}
        style={s.input}
      />
      <TextButton
        label="I don’t have my code"
        onPress={onLost}
        style={s.lost}
      />
    </Screen>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    hero: { alignItems: "center", gap: 6, paddingVertical: 12 },
    code: {
      ...common.title,
      color: c.onPrimary,
      fontSize: type.display,
      lineHeight: 40,
      letterSpacing: 3,
      fontVariant: ["tabular-nums"],
    },
    soft: { ...common.hint, color: c.heroText, textAlign: "center" },
    error: { ...common.error, textAlign: "center" },
    intro: { ...common.copy, marginBottom: 16 },
    input: { letterSpacing: 2 },
    lost: { alignSelf: "flex-start", marginTop: 8 },
  });
});
