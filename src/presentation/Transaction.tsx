import { commonStyles, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { LedgerRuleError } from "../application/errors";
import { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Icon, ScreenHeader, Tap } from "./ui";
import { MAX_BALANCE, peso } from "../domain/money";
import type { Entry, Customer } from "../domain/activity";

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
  const s = useStyles();
  const common = useCommon();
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
  const row = (label: string, value: string) => (
    <View style={s.row}>
      <Text style={s.sub}>{label}</Text>
      <Text style={s.bold}>{value}</Text>
    </View>
  );
  const title = e.original
    ? "Reversal"
    : e.amount < 0
      ? "Bayad received"
      : "Utang added";
  return (
    <ScrollView
      key={String(voiding)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.body}
    >
      <ScreenHeader
        title={voiding ? "Void transaction" : "Transaction"}
        onBack={onBack}
      />
      {!voiding && (
        <LinearGradient colors={c.hero} style={s.hero}>
          <View style={s.circle}>
            <Icon name={e.amount < 0 ? "down" : "up"} color={c.onLime} />
          </View>
          <Text style={s.white}>{title}</Text>
          <Text style={s.money}>{cash(Math.abs(e.amount))}</Text>
          <Text style={s.white}>
            {new Date(e.created).toLocaleString()} · #{e.id}
          </Text>
        </LinearGradient>
      )}
      <Tap disabled={voiding} onPress={onProfile} style={[s.row, common.panel]}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{customer.name}</Text>
          {!!customer.phone && <Text style={s.sub}>{customer.phone}</Text>}
        </View>
        {!voiding && <Icon name="right" />}
      </Tap>
      <View style={s.panel}>
        {!voiding &&
          row(
            "Status",
            e.reversal
              ? "Voided · #" + e.reversal
              : e.original
                ? "Reverses #" + e.original
                : "Recorded",
          )}
        {row(
          voiding ? "Reversal" : "Balance change",
          cash(voiding ? -e.amount : e.amount),
        )}
        {row("Current balance", cash(customer.balance))}
        {voiding && row("New balance", cash(after))}
      </View>
      {!!e.note && (
        <Text style={s.sub}>
          {e.original ? "Reason" : "Note"} · {e.note}
        </Text>
      )}
      {!!reason && <Text style={s.sub}>Void reason · {reason}</Text>}
      {voiding ? (
        <>
          <Text style={s.sub}>
            The original stays in history. A reversing entry offsets it. This
            cannot be undone.
          </Text>
          <Text style={s.bold}>Reason for voiding</Text>
          <TextInput
            style={s.input}
            accessibilityLabel="Reason for voiding"
            value={note}
            onChangeText={setNote}
            maxLength={120}
            placeholder="e.g. Duplicate entry"
            placeholderTextColor={c.muted}
            multiline
          />
          <Tap
            disabled={!note.trim() || !canVoid}
            onPress={submit}
            style={[
              common.button,
              common.danger,
              (!note.trim() || !canVoid) && common.disabled,
            ]}
          >
            <Text style={common.white}>
              Confirm void · {cash(Math.abs(e.amount))}
            </Text>
          </Tap>
          <Tap style={s.action} onPress={onBack}>
            <Text style={s.bold}>Cancel</Text>
          </Tap>
        </>
      ) : canVoid ? (
        <Tap style={s.action} onPress={onVoid}>
          <Text style={[s.bold, { color: c.dangerText }]}>
            Void transaction
          </Text>
        </Tap>
      ) : e.reversal || e.original ? (
        <Tap style={s.action} onPress={onAll}>
          <Text style={s.bold}>View activity</Text>
        </Tap>
      ) : (
        <Text style={s.sub}>
          This reversal would take the balance outside the allowed range. Check
          later transactions first.
        </Text>
      )}
    </ScrollView>
  );
}
const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    body: { ...common.body, gap: 14 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      flexWrap: "wrap",
      gap: 6,
    },
    hero: { borderRadius: 24, alignItems: "center", padding: 23, gap: 9 },
    white: {
      color: c.onPrimary,
      fontSize: 15,
      fontWeight: "600",
      textAlign: "center",
    },
    money: { fontSize: 33, color: c.onPrimary, fontWeight: "700" },
    title: { fontSize: 19, fontWeight: "700", color: c.ink },
    bold: { fontWeight: "700", fontSize: 15, color: c.green },
    sub: { fontSize: 15, lineHeight: 22, color: c.muted },
    panel: common.panel,
    action: {
      minHeight: 46,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
    },
    circle: { backgroundColor: c.lime, borderRadius: 24, padding: 10 },
    input: {
      borderWidth: 1,
      borderColor: c.control,
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 15,
      minHeight: 72,
      fontSize: 16,
      color: c.ink,
    },
  });
});
