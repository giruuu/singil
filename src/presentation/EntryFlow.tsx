import { useEffect, useRef, useState } from "react";
import {
  BackHandler,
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
import { Icon } from "./ui";
import { cents, peso } from "../domain/money";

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

const MAX_BALANCE = 99999999999;
const CHIPS = [5000, 10000, 50000];
const NOTE_MAX = 200;
const C = {
  bg: "#f7f8f5",
  ink: "#132f2b",
  muted: "#61736e",
  green: "#006753",
  primary: "#005c4c",
  line: "#e3e9e4",
  chip: "#e4efe8",
  soft: "#e6f1e9",
  lime: "#d6f783",
  avatar: "#e3eee7",
  error: "#a43b16",
  border: "#d6e1db",
};

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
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

  // Android hardware Back mirrors the on-screen Back buttons.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (savingRef.current && stage !== "success") return true;
      if (stage === "review") setStage("edit");
      else if (stage === "success") onDone();
      else onBack();
      return true;
    });
    return () => sub.remove();
  }, [stage, onBack, onDone]);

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
          <View style={s.successIcon}>
            <Icon name="check" color={C.ink} size={28} />
          </View>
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
        <Header title="Review" onBack={() => !saving && setStage("edit")} />
        {customerRow()}
        <Text style={s.label}>{utang ? "Utang to add" : "Bayad received"}</Text>
        <Text style={s.big}>{peso(amount)}</Text>
        <View style={s.panel}>
          <View style={s.detail}>
            <Text style={s.detailText}>Previous balance</Text>
            <Text style={s.detailValue}>{peso(balance)}</Text>
          </View>
          <View style={[s.detail, s.detailSplit]}>
            <Text style={[s.detailText, { color: C.green }]}>New balance</Text>
            <Text style={[s.detailValue, { color: C.green }]}>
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
        <Header title={title} onBack={onBack} />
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
            placeholderTextColor="#9aa8a3"
            keyboardType="decimal-pad"
            inputMode="decimal"
            maxLength={12}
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
            {chips.map((c) => {
              const selected = amount === c.value;
              return (
                <Pressable
                  key={c.label}
                  onPress={() => fill(c.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    s.chip,
                    practice && !canReview && s.focus,
                    selected && s.chipSelected,
                    pressed && s.pressed,
                  ]}
                >
                  <Text style={[s.chipText, selected && { color: "white" }]}>
                    {c.label}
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
          placeholderTextColor="#9aa8a3"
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
          style={[
            s.primary,
            { marginVertical: 0 },
            practice && canReview && s.focus,
          ]}
          textStyle={s.primaryText}
        />
      </View>
    </View>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={s.header}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        style={({ pressed }) => [s.back, pressed && s.pressed]}
      >
        <Icon name="back" color={C.green} size={22} />
        <Text style={s.linkText}>Back</Text>
      </Pressable>
      <Text style={s.h2} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      <View style={s.back} />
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
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        style,
        disabled && { opacity: 0.4 },
        pressed && s.pressed,
      ]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  focus: { outlineWidth: 3, outlineColor: "#88bd36", outlineOffset: 2 },
  root: { flex: 1, backgroundColor: C.bg },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  content: { padding: 20, flexGrow: 1 },
  pressed: { opacity: 0.65 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    marginBottom: 15,
    gap: 10,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 44,
    minWidth: 72,
  },
  h1: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -1.4,
    color: C.ink,
    textAlign: "center",
  },
  h2: {
    flexShrink: 1,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: C.ink,
  },
  small: { fontSize: 12, color: C.muted, marginTop: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  avatar: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: C.avatar,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: C.green, fontWeight: "700", fontSize: 14 },
  rowName: { fontSize: 15, fontWeight: "600", color: C.ink },
  rowAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: C.ink,
    letterSpacing: -0.35,
    fontVariant: ["tabular-nums"],
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: C.ink,
    marginTop: 20,
    marginBottom: 8,
  },
  optional: { fontWeight: "400", color: C.muted },
  entry: { position: "relative", justifyContent: "center" },
  peso: {
    position: "absolute",
    left: 16,
    fontSize: 26,
    color: C.green,
    zIndex: 1,
  },
  amount: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 46,
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -1,
    color: C.ink,
    fontVariant: ["tabular-nums"],
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 12 },
  chip: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 9,
    borderRadius: 14,
    backgroundColor: C.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: C.primary },
  chipText: { fontSize: 14, fontWeight: "700", color: C.ink },
  balance: {
    marginTop: 6,
    backgroundColor: C.soft,
    paddingHorizontal: 15,
    paddingVertical: 4,
    borderRadius: 16,
  },
  error: { color: C.error, paddingVertical: 13, fontSize: 14, lineHeight: 20 },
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
    borderTopColor: "#ccd9d1",
  },
  detailText: { fontSize: 15, color: C.ink },
  detailValue: {
    marginLeft: "auto",
    fontSize: 17,
    fontWeight: "700",
    color: C.ink,
    fontVariant: ["tabular-nums"],
  },
  noteValue: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: 15,
    fontWeight: "500",
  },
  note: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    color: C.ink,
  },
  big: {
    fontSize: 38,
    fontWeight: "600",
    letterSpacing: -1.6,
    color: C.ink,
    marginTop: 2,
    marginBottom: 11,
    fontVariant: ["tabular-nums"],
  },
  panel: {
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#e1e6e1",
    borderRadius: 18,
    backgroundColor: "white",
  },
  btn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  primary: {
    minHeight: 54,
    marginVertical: 18,
    borderRadius: 16,
    backgroundColor: C.primary,
    paddingHorizontal: 16,
  },
  primaryText: { color: "white", fontSize: 15, fontWeight: "700" },
  linkText: { color: C.green, fontSize: 15, fontWeight: "700" },
  center: { alignItems: "center", marginTop: 44, marginBottom: 26 },
  successIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successName: { fontSize: 15, fontWeight: "600", color: C.ink },
});
