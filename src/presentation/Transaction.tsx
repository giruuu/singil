import { LedgerRuleError } from "../application/errors";
import { useRef, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { MAX_BALANCE, peso } from "../domain/money";
import type { Entry, Customer } from "../domain/activity";
import { dateTime } from "./dates";
import { CustomerRow } from "./EntryRow";
import { signed } from "./format";
import { useCommon } from "./styles";
import { useTheme } from "./theme";
import {
  BalanceCard,
  Button,
  Detail,
  EntryBadge,
  Field,
  Notice,
  ScreenHeader,
  TextButton,
} from "./ui";

export default function Transaction({
  entry: e,
  customer,
  reason,
  onBack,
  onProfile,
  onSaved,
  reverse,
  onAll,
  voiding,
  onVoid,
  masked,
}: {
  entry: Entry;
  customer: Customer;
  reason?: string;
  onBack: () => void;
  onProfile: () => void;
  reverse: (entry: Entry, reason: string) => void;
  onSaved: () => void;
  onAll: () => void;
  voiding: boolean;
  onVoid: () => void;
  masked: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const [note, setNote] = useState("");
  const busy = useRef(false);
  const after = customer.balance - e.amount;
  const cash = (v: number) => (masked ? "••••" : peso(v));
  const canVoid =
    !e.original && !e.reversal && after >= 0 && after <= MAX_BALANCE;
  function submit() {
    if (!canVoid || !note.trim() || busy.current) return;
    busy.current = true;
    try {
      reverse(e, note);
    } catch (error) {
      busy.current = false;
      Alert.alert(
        "Void failed",
        error instanceof LedgerRuleError
          ? "Check the transaction and current balance."
          : "Couldn’t save to this device. Check available storage and try again.",
      );
      return;
    }
    onSaved();
  }
  const change = (v: number) => (masked ? "••••" : signed(v));
  const title = e.original
    ? "Reversal"
    : e.amount < 0
      ? "Bayad received"
      : "Utang added";
  return (
    <ScrollView
      key={String(voiding)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[s.body, { gap: 16 }]}
    >
      <View style={{ marginBottom: -16 }}>
        <ScreenHeader
          title={voiding ? "Void transaction" : "Transaction"}
          onBack={onBack}
        />
      </View>
      {!voiding && (
        <BalanceCard
          label={title}
          amount={Math.abs(e.amount)}
          masked={masked}
          action={<EntryBadge credit={e.amount > 0} onHero />}
        >
          <Text style={[s.hint, { color: c.heroText, marginTop: 8 }]}>
            {dateTime(e.created)} · #{e.id}
          </Text>
        </BalanceCard>
      )}
      <CustomerRow
        customer={customer}
        onPress={voiding ? undefined : onProfile}
      />
      <View style={[s.panel, { paddingVertical: 4 }]}>
        {voiding ? (
          <Detail first label="Reversal" value={change(-e.amount)} />
        ) : (
          <>
            <Detail
              first
              label="Status"
              value={
                e.reversal
                  ? "Voided · #" + e.reversal
                  : e.original
                    ? "Reverses #" + e.original
                    : "Recorded"
              }
            />
            <Detail label="Balance change" value={change(e.amount)} />
          </>
        )}
        <Detail
          label="Current balance"
          value={cash(customer.balance)}
          strong={!voiding}
        />
        {voiding && <Detail strong label="New balance" value={cash(after)} />}
        {!!e.note && (
          <Detail label={e.original ? "Reason" : "Note"} value={e.note} />
        )}
        {!!reason && <Detail label="Void reason" value={reason} />}
      </View>
      {voiding ? (
        <>
          <Notice
            warm
            icon="receipt"
            text="The original stays in history. A reversing entry offsets it. This cannot be undone."
          />
          <View style={{ marginBottom: -16 }}>
            <Field
              label="Reason for voiding"
              value={note}
              onChangeText={setNote}
              maxLength={120}
              placeholder="e.g. Duplicate entry"
              multiline
              style={{ minHeight: 72, paddingVertical: 12 }}
            />
          </View>
          <Button
            label={"Confirm void · " + cash(Math.abs(e.amount))}
            tone="danger"
            disabled={!note.trim() || !canVoid}
            onPress={submit}
          />
          <TextButton label="Cancel" onPress={onBack} />
        </>
      ) : canVoid ? (
        <Button
          label="Void transaction"
          tone="dangerOutlined"
          onPress={onVoid}
        />
      ) : e.reversal || e.original ? (
        <Button label="View activity" tone="outlined" onPress={onAll} />
      ) : (
        <Notice
          warm
          icon="receipt"
          text="This reversal would take the balance outside the allowed range. Check later transactions first."
        />
      )}
    </ScrollView>
  );
}
