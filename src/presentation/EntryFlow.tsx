import { radius, type, useCommon } from "./styles";
import { useTheme } from "./theme";
import { CustomerRow } from "./EntryRow";
import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, ScrollView, Text, View } from "react-native";
import { useFeedback } from "./feedback";
import { Appear } from "./motion";
import {
  BalanceCard,
  Button,
  Detail,
  EntryBadge,
  Field,
  IconCircle,
  ScreenHeader,
  Tap,
  TextButton,
} from "./ui";
import { Spot, useSpotScroll } from "./spot";
import { useBackHandler } from "./Security";
import type { Customer } from "../domain/activity";
import { cents, MAX_BALANCE, peso } from "../domain/money";

type Props = {
  customer: Customer;
  mode: 1 | -1;
  onBack: () => void;
  onSave: (signedCentavos: number, note: string) => boolean;
  onDone: () => void;
  onCustomer: () => void;
  /** Shows a filled-in example instead of an empty form, for the tour. */
  example?: { amount: number; stage: Stage };
};
type Stage = "edit" | "review" | "success";
type Saved = { amount: number; previous: number; after: number; name: string };

const CHIPS = [5000, 10000, 50000];
const NOTE_MAX = 200;
const typed = (centavos: number) => (centavos / 100).toFixed(2);

export default function EntryFlow({
  customer,
  mode,
  onBack,
  onSave,
  onDone,
  onCustomer,
  example,
}: Props) {
  const s = useCommon();
  const scroll = useSpotScroll();
  const c = useTheme().colors;
  const { signal } = useFeedback();
  const [stage, setStage] = useState<Stage>(example?.stage ?? "edit");
  const [raw, setRaw] = useState(example ? typed(example.amount) : "");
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
  const canReview = amount > 0 && !overpay && !invalid;
  const chips = [
    ...CHIPS.filter((x) => utang || x < balance).map((x) => ({
      label: "₱" + x / 100,
      value: x,
    })),
    ...(!utang && balance > 0
      ? [{ label: "Bayad lahat", value: balance }]
      : []),
  ];

  // If the entry became invalid while reviewing (e.g. balance changed), go back to editing.
  useEffect(() => {
    if (stage === "review" && !canReview && !savingRef.current)
      setStage("edit");
  }, [stage, canReview]);

  function leave() {
    if (!raw.trim() && !note.trim()) return onBack();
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
  }, !example);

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
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", gap: 4, marginVertical: 40 }}>
          <Appear pop style={{ marginBottom: 12 }}>
            <IconCircle name="check" tone="lime" large />
          </Appear>
          <Text style={[s.title, s.center]} accessibilityRole="header">
            {utang ? "Utang added" : "Bayad recorded"}
          </Text>
          <Text style={[s.amount, { fontSize: type.display }]}>
            {peso(saved.amount)}
          </Text>
          <Text style={s.bold}>{saved.name}</Text>
          <Text style={s.hint}>Balance · {peso(saved.after)}</Text>
        </View>
        <View style={{ gap: 12 }}>
          <Button label="Done" onPress={onDone} />
          <Button label="View customer" tone="outlined" onPress={onCustomer} />
        </View>
      </ScrollView>
    );
  }

  const reviewing = stage === "review";
  return (
    <View style={s.flex}>
      <ScrollView
        key={stage}
        ref={scroll}
        keyboardDismissMode="on-drag"
        style={s.flex}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={reviewing ? "Review" : title}
          disabled={saving}
          onBack={reviewing ? () => setStage("edit") : leave}
        />
        {reviewing ? (
          <View style={{ gap: 16 }}>
            <BalanceCard
              label={utang ? "Utang to add" : "Bayad received"}
              amount={amount}
              action={<EntryBadge credit={utang} onHero />}
            />
            <CustomerRow customer={customer} />
            <View style={[s.panel, { paddingVertical: 4 }]}>
              <Detail first label="Previous balance" value={peso(balance)} />
              <Detail strong label="New balance" value={peso(after)} />
              {!!note.trim() && <Detail label="Note" value={note.trim()} />}
            </View>
            <TextButton
              label="Edit amount"
              onPress={() => setStage("edit")}
              disabled={saving}
            />
          </View>
        ) : (
          <>
            <CustomerRow
              customer={customer}
              trailing={peso(balance)}
              style={{ marginBottom: 16 }}
            />
            <Spot id="amount">
              <Field
                label="Amount in pesos"
                prefix={
                  <Text style={{ fontSize: type.title, color: c.green }}>
                    ₱
                  </Text>
                }
                value={raw}
                onChangeText={setRaw}
                placeholder="0.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
                maxLength={14}
                autoFocus={!example}
                returnKeyType="done"
                onSubmitEditing={review}
                error={
                  overpay
                    ? `Payment is ${peso(-after)} over the balance. Tap Bayad lahat to record ${peso(balance)}.`
                    : invalid
                      ? "Enter a valid positive amount within the balance limit."
                      : undefined
                }
                style={{
                  minHeight: 60,
                  fontSize: type.display,
                  fontWeight: "600",
                  fontVariant: ["tabular-nums"],
                }}
              />
              {!!chips.length && (
                <View style={[s.line, { gap: 8, marginBottom: 16 }]}>
                  {chips.map((chip) => {
                    const selected = amount === chip.value;
                    return (
                      <Tap
                        press
                        key={chip.label}
                        onPress={() => setRaw(typed(chip.value))}
                        accessibilityState={{ selected }}
                        style={[
                          s.link,
                          s.tonal,
                          { flexGrow: 1, borderRadius: radius.sm },
                          selected && { backgroundColor: c.primary },
                        ]}
                      >
                        <Text
                          style={[
                            s.action,
                            {
                              fontSize: type.small,
                              color: selected ? c.onPrimary : c.ink,
                            },
                          ]}
                        >
                          {chip.label}
                        </Text>
                      </Tap>
                    );
                  })}
                </View>
              )}
            </Spot>
            {!overpay && !invalid && (
              <View
                accessibilityLiveRegion="polite"
                style={[s.panel, { paddingVertical: 4, marginBottom: 16 }]}
              >
                <Detail first strong label="New balance" value={peso(after)} />
              </View>
            )}
            <Field
              label="Note"
              optional
              value={note}
              onChangeText={setNote}
              placeholder={
                utang ? "e.g. 2 kilo bigas, 1 sardinas" : "e.g. GCash"
              }
              maxLength={NOTE_MAX}
            />
          </>
        )}
      </ScrollView>
      <View style={s.footer}>
        <Button
          spot="confirm"
          style={{ width: "100%", maxWidth: 540 }}
          label={
            reviewing
              ? (saving ? "Saving… " : `Confirm ${word} · `) + peso(amount)
              : "Review " + word
          }
          onPress={reviewing ? confirm : review}
          disabled={reviewing ? saving : !canReview}
        />
      </View>
    </View>
  );
}
