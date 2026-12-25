import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, Text, useWindowDimensions, View } from "react-native";
import type { Customer } from "../domain/activity";
import { cents, MAX_BALANCE, peso } from "../domain/money";
import { CustomerHead, CustomerRow } from "./EntryRow";
import { useFeedback } from "./feedback";
import { useCount } from "./motion";
import Screen, { Figure, Outcome } from "./Screen";
import { useBackHandler } from "./Security";
import { Spot, useSpotScroll } from "./spot";
import { radius, type, useCommon } from "./styles";
import { useTheme } from "./theme";
import { Button, Detail, EntryBadge, Field, Tap, TextButton } from "./ui";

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
type Saved = { amount: number; previous: number; after: number };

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
  const small = useWindowDimensions().height < 520;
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
    const snapshot: Saved = { amount, previous: balance, after };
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

  if (stage === "success" && saved)
    return (
      <Screen
        hero={
          <Outcome
            icon="check"
            title={utang ? "Utang added" : "Bayad recorded"}
            amount={peso(saved.amount)}
          />
        }
        footer={
          <>
            <Button grow label="Done" onPress={onDone} />
            <Button
              grow
              label="View customer"
              tone="outlined"
              onPress={onCustomer}
            />
          </>
        }
      >
        <View style={{ gap: 16 }}>
          <CustomerRow customer={customer} />
          <BalanceChange before={saved.previous} after={saved.after} counting />
        </View>
      </Screen>
    );

  if (stage === "review")
    return (
      <Screen
        key="review"
        title="Review"
        onBack={() => setStage("edit")}
        disabled={saving}
        action={
          <TextButton
            onHero
            label="Edit"
            accessibilityLabel="Edit amount"
            disabled={saving}
            onPress={() => setStage("edit")}
          />
        }
        hero={
          <Figure
            label={utang ? "Utang to add" : "Bayad received"}
            amount={amount}
            side={<EntryBadge credit={utang} onHero />}
          />
        }
        footer={
          <Button
            grow
            spot="confirm"
            label={(saving ? "Saving… " : `Confirm ${word} · `) + peso(amount)}
            onPress={confirm}
            disabled={saving}
          />
        }
      >
        <View style={{ gap: 16 }}>
          <CustomerRow customer={customer} />
          <BalanceChange before={balance} after={after} note={note.trim()} />
        </View>
      </Screen>
    );

  return (
    <Screen
      key="edit"
      scrollRef={scroll}
      title={utang ? "Add utang" : "Record bayad"}
      onBack={leave}
      hero={
        <CustomerHead customer={customer} text={"Balance · " + peso(balance)} />
      }
      footnote={
        <View accessibilityLiveRegion="polite" style={s.line}>
          <Text style={s.hint}>New balance</Text>
          <Text style={s.amount}>{overpay || invalid ? "—" : peso(after)}</Text>
        </View>
      }
      footer={
        <Button
          grow
          label={"Review " + word}
          onPress={review}
          disabled={!canReview}
        />
      }
    >
      {/* A low screen only has room to explain the field itself. */}
      <Spot id={small ? undefined : "amount"}>
        <Spot id={small ? "amount" : undefined}>
          <Field
            label="Amount in pesos"
            prefix={
              <Text style={{ fontSize: type.title, color: c.green }}>₱</Text>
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
        </Spot>
        {!!chips.length && (
          <View style={[s.line, { gap: 8, marginBottom: 20 }]}>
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
                    {
                      // Equal widths; the full balance gets its own row.
                      flexGrow: 1,
                      flexBasis: chip.value === balance && !utang ? "100%" : 0,
                      paddingHorizontal: 8,
                      borderRadius: radius.sm,
                    },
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
      <Field
        label="Note"
        optional
        value={note}
        onChangeText={setNote}
        placeholder={utang ? "e.g. 2 kilo bigas, 1 sardinas" : "e.g. GCash"}
        maxLength={NOTE_MAX}
      />
    </Screen>
  );
}

function BalanceChange({
  before,
  after,
  note,
  counting = false,
}: {
  before: number;
  after: number;
  note?: string;
  /** Counts to the new balance, once it has been saved. */
  counting?: boolean;
}) {
  const s = useCommon();
  const shown = useCount(counting ? before : after, after);
  return (
    <View style={[s.panel, { paddingVertical: 4 }]}>
      <Detail first label="Previous balance" value={peso(before)} />
      <Detail strong label="New balance" value={peso(shown)} />
      {!!note && <Detail label="Note" value={note} />}
    </View>
  );
}
