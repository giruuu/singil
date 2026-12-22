import { commonStyles, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { initials } from "./EntryRow";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useFeedback } from "./feedback";
import { Appear } from "./motion";
import { Icon, ScreenHeader } from "./ui";
import { useBackHandler } from "./Security";
import { cents, MAX_BALANCE, peso } from "../domain/money";

type Customer = { id: number; name: string; phone: string; balance: number };
type Props = {
  customer: Customer;
  mode: 1 | -1;
  onBack: () => void;
  onSave: (signedCentavos: number, note: string) => boolean;
  onDone: () => void;
  onCustomer: () => void;
  practice?: (phase: "amount" | "review" | "confirm" | "done") => void;
};
type Stage = "edit" | "review" | "success";
type Saved = { amount: number; previous: number; after: number; name: string };

const CHIPS = [5000, 10000, 50000];
const NOTE_MAX = 200;
function maskedPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 4 ? "09•• ••• " + digits.slice(-4) : "";
}

export default function EntryFlow({
  customer,
  mode,
  onBack,
  onSave,
  onDone,
  onCustomer,
  practice,
}: Props) {
  const s = useStyles();
  const c = useTheme().colors;
  const { signal } = useFeedback();
  const [stage, setStage] = useState<Stage>("edit");
  const [raw, setRaw] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const savingRef = useRef(false);

  const utang = mode > 0;
  const balance = customer.balance;
  const amount = cents(raw);
  const after = balance + mode * amount;
  const overpay = after < 0;
  const invalid = (raw.trim() !== "" && !amount) || after > MAX_BALANCE;
  const target = utang ? 10000 : 4000;
  const canReview =
    amount > 0 && !overpay && !invalid && (!practice || amount === target);
  useEffect(() => {
    practice?.(
      stage === "success"
        ? "done"
        : stage === "review"
          ? "confirm"
          : canReview
            ? "review"
            : "amount",
    );
  }, [practice, stage, canReview]);
  const chips = [
    ...(practice ? [target] : CHIPS)
      .filter((x) => utang || x < balance)
      .map((x) => ({
        label: "₱" + x / 100,
        value: x,
      })),
    ...(!practice && !utang && balance > 0
      ? [{ label: "Bayad lahat", value: balance }]
      : []),
  ];

  // If the entry became invalid while reviewing (e.g. balance changed), go back to editing.
  useEffect(() => {
    if (stage === "review" && !canReview && !savingRef.current)
      setStage("edit");
  }, [stage, canReview]);

  function leave() {
    if (practice || (!raw.trim() && !note.trim())) return onBack();
    Alert.alert("Discard this entry?", "What you typed hasn’t been saved.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: onBack },
    ]);
  }

  // Android hardware Back mirrors the on-screen Back buttons.
  useBackHandler(() => {
    if (savingRef.current && stage !== "success") return;
    if (stage === "review") setStage("edit");
    else if (stage === "success") onDone();
    else leave();
  });

  function fill(n: number) {
    setRaw((n / 100).toFixed(2));
  }
  function change(text: string) {
    setRaw(text);
  }
  function review() {
    if (!canReview) return;
    Keyboard.dismiss();
    setStage("review");
  }
  function confirm() {
    if (savingRef.current || stage !== "review" || !canReview) return;
    savingRef.current = true;
    setSaving(true);
    const snapshot: Saved = {
      amount,
      previous: balance,
      after,
      name: customer.name,
    };
    let ok = false;
    try {
      ok = onSave(mode * amount, note.trim());
    } catch {
      ok = false;
    }
    if (ok) {
      setSaved(snapshot);
      setStage("success");
      signal("saved");
      // savingRef stays true: an entry can only be saved once per flow.
    } else {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const word = utang ? "utang" : "bayad";
  const title = utang ? "Add utang" : "Record bayad";

  if (stage === "success" && saved) {
    return (
      <ScrollView
        style={s.root}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.center}>
          <Appear pop style={s.successIcon}>
            <Icon name="check" color={c.onLime} size="lg" />
          </Appear>
          <Text style={s.h1} accessibilityRole="header">
            {utang ? "Utang added" : "Bayad recorded"}
          </Text>
          <Text style={s.big}>{peso(saved.amount)}</Text>
          <Text style={s.successName}>{saved.name}</Text>
          <Text style={s.small}>Balance · {peso(saved.after)}</Text>
        </View>
        <Btn
          label="Done"
          onPress={onDone}
          style={[s.primary, practice && s.focus]}
          textStyle={s.primaryText}
        />
        {!practice && (
          <Btn
            label="View customer"
            onPress={onCustomer}
            textStyle={s.linkText}
          />
        )}
      </ScrollView>
    );
  }

  const customerRow = (trailing?: string) => (
    <View style={s.row}>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initials(customer.name)}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowName} numberOfLines={1}>
          {customer.name}
        </Text>
        {maskedPhone(customer.phone) ? (
          <Text style={s.small}>{maskedPhone(customer.phone)}</Text>
        ) : null}
      </View>
      {trailing ? <Text style={s.rowAmount}>{trailing}</Text> : null}
    </View>
  );

  if (stage === "review") {
    return (
      <ScrollView
        style={s.root}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Review"
          disabled={saving}
          onBack={() => setStage("edit")}
        />
        {customerRow()}
        <Text style={s.label}>{utang ? "Utang to add" : "Bayad received"}</Text>
        <Text style={s.big}>{peso(amount)}</Text>
        <View style={s.panel}>
          <View style={s.detail}>
            <Text style={s.detailText}>Previous balance</Text>
            <Text style={s.detailValue}>{peso(balance)}</Text>
          </View>
          <View style={[s.detail, s.detailSplit]}>
            <Text style={[s.detailText, { color: c.green }]}>New balance</Text>
            <Text style={[s.detailValue, { color: c.green }]}>
              {peso(after)}
            </Text>
          </View>
          {note.trim() ? (
            <View style={[s.detail, s.detailSplit]}>
              <Text style={s.detailText}>Note</Text>
              <Text style={[s.detailValue, s.noteValue]}>{note.trim()}</Text>
            </View>
          ) : null}
        </View>
        <Btn
          label={
            (saving ? "Saving… " : "Confirm " + word + " · ") + peso(amount)
          }
          onPress={confirm}
          disabled={saving}
          style={[s.primary, practice && s.focus]}
          textStyle={s.primaryText}
        />
        <Btn
          label="Edit amount"
          onPress={() => setStage("edit")}
          disabled={saving}
          textStyle={s.linkText}
        />
      </ScrollView>
    );
  }

  return (
    <View style={s.root}>
      <ScrollView
        keyboardDismissMode="on-drag"
        style={s.root}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader title={title} onBack={leave} />
        {customerRow(peso(balance))}
        <Text style={s.label} nativeID="amountLabel">
          Amount in pesos
        </Text>
        <View style={s.entry}>
          <Text style={s.peso}>₱</Text>
          <TextInput
            value={raw}
            onChangeText={change}
            placeholder="0.00"
            placeholderTextColor={c.muted}
            keyboardType="decimal-pad"
            inputMode="decimal"
            maxLength={14}
            autoFocus={!practice}
            accessibilityLabel="Amount in pesos"
            accessibilityLabelledBy="amountLabel"
            returnKeyType="done"
            onSubmitEditing={review}
            style={s.amount}
          />
        </View>
        {chips.length ? (
          <View style={s.chips}>
            {chips.map((chip) => {
              const selected = amount === chip.value;
              return (
                <Pressable
                  key={chip.label}
                  onPress={() => fill(chip.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    s.chip,
                    practice && !canReview && s.focus,
                    selected && s.chipSelected,
                    pressed && s.pressed,
                  ]}
                >
                  <Text
                    style={[s.chipText, selected && { color: c.onPrimary }]}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <View style={s.balance} accessibilityLiveRegion="polite">
          {overpay ? (
            <Text style={s.error}>
              Payment is {peso(-after)} over the balance. Tap Bayad lahat to
              record {peso(balance)}.
            </Text>
          ) : invalid ? (
            <Text style={s.error}>
              Enter a valid positive amount within the balance limit.
            </Text>
          ) : (
            <View style={s.detail}>
              <Text style={s.detailText}>New balance</Text>
              <Text style={s.detailValue}>{peso(after)}</Text>
            </View>
          )}
        </View>
        <Text style={s.label} nativeID="noteLabel">
          Note <Text style={s.optional}>(optional)</Text>
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={utang ? "e.g. 2 kilo bigas, 1 sardinas" : "e.g. GCash"}
          placeholderTextColor={c.muted}
          maxLength={NOTE_MAX}
          accessibilityLabel="Note, optional"
          accessibilityLabelledBy="noteLabel"
          style={s.note}
        />
      </ScrollView>
      <View style={s.footer}>
        <Btn
          label={"Review " + word}
          onPress={review}
          disabled={!canReview}
          style={[s.primary, s.footerButton, practice && canReview && s.focus]}
          textStyle={s.primaryText}
        />
      </View>
    </View>
  );
}

function Btn({
  label,
  onPress,
  disabled,
  style,
  textStyle,
}: {
  label: string;
  onPress: PressableProps["onPress"];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: object;
}) {
  const s = useStyles();
  const common = useCommon();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        style,
        disabled && common.disabled,
        pressed && s.pressed,
      ]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    focus: { outlineWidth: 3, outlineColor: c.focus, outlineOffset: 2 },
    root: { flex: 1, backgroundColor: c.bg },
    footer: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: c.line,
    },
    footerButton: {
      marginVertical: 0,
      width: "100%",
      maxWidth: 540,
      alignSelf: "center",
    },
    content: { ...common.body, flexGrow: 1 },
    pressed: { opacity: 0.65 },
    h1: {
      fontSize: 28,
      fontWeight: "700",
      letterSpacing: -1.4,
      color: c.ink,
      textAlign: "center",
    },
    small: { fontSize: 13, color: c.muted, marginTop: 4 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: c.line,
    },
    avatar: {
      width: 39,
      height: 39,
      borderRadius: 20,
      backgroundColor: c.tint,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { color: c.green, fontWeight: "700", fontSize: 14 },
    rowName: { fontSize: 15, fontWeight: "600", color: c.ink },
    rowAmount: {
      fontSize: 15,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.35,
      fontVariant: ["tabular-nums"],
    },
    label: {
      fontSize: 15,
      fontWeight: "600",
      color: c.ink,
      marginTop: 20,
      marginBottom: 8,
    },
    optional: { fontWeight: "400", color: c.muted },
    entry: { position: "relative", justifyContent: "center" },
    peso: {
      position: "absolute",
      left: 16,
      fontSize: 26,
      color: c.green,
      zIndex: 1,
    },
    amount: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.control,
      borderRadius: 14,
      paddingVertical: 12,
      paddingRight: 14,
      paddingLeft: 46,
      fontSize: 32,
      fontWeight: "600",
      letterSpacing: -1,
      color: c.ink,
      fontVariant: ["tabular-nums"],
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginVertical: 12,
    },
    chip: {
      flexGrow: 1,
      minHeight: 44,
      paddingHorizontal: 9,
      borderRadius: 14,
      backgroundColor: c.tint,
      alignItems: "center",
      justifyContent: "center",
    },
    chipSelected: { backgroundColor: c.primary },
    chipText: { fontSize: 14, fontWeight: "700", color: c.ink },
    balance: {
      marginTop: 6,
      backgroundColor: c.tint,
      paddingHorizontal: 15,
      paddingVertical: 4,
      borderRadius: 16,
    },
    error: {
      color: c.error,
      paddingVertical: 13,
      fontSize: 14,
      lineHeight: 20,
    },
    detail: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      paddingVertical: 14,
    },
    detailSplit: {
      borderTopWidth: 1,
      borderStyle: "dashed",
      borderTopColor: c.line,
    },
    detailText: { fontSize: 15, color: c.ink },
    detailValue: {
      marginLeft: "auto",
      fontSize: 17,
      fontWeight: "700",
      color: c.ink,
      fontVariant: ["tabular-nums"],
    },
    noteValue: {
      flexShrink: 1,
      textAlign: "right",
      fontSize: 15,
      fontWeight: "500",
    },
    note: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.control,
      borderRadius: 14,
      padding: 14,
      fontSize: 16,
      color: c.ink,
    },
    big: {
      fontSize: 38,
      fontWeight: "600",
      letterSpacing: -1.6,
      color: c.ink,
      marginTop: 2,
      marginBottom: 11,
      fontVariant: ["tabular-nums"],
    },
    panel: {
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 18,
      backgroundColor: c.surface,
    },
    btn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
    primary: { ...common.button, marginVertical: 18 },
    primaryText: common.white,
    linkText: { color: c.green, fontSize: 15, fontWeight: "700" },
    center: { alignItems: "center", marginTop: 44, marginBottom: 26 },
    successIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: c.lime,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    successName: { fontSize: 15, fontWeight: "600", color: c.ink },
  });
});
