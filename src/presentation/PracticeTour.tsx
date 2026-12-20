import { useState, useEffect } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "./ui";
import { peso } from "../domain/money";
import {
  CustomerFields,
  CustomerActions,
  NewCustomerButton,
  focus,
} from "./CustomerControls";
import { s, tabs } from "./styles";
import TourBanner from "./TourBanner";
import EntryFlow from "./EntryFlow";
// Practice deliberately has no database handle or live ledger callbacks.
export default function PracticeTour({ onExit }: { onExit: () => void }) {
  const [name, setName] = useState("");
  const [screen, go] = useState<
    "list" | "new" | "profile" | "entry" | "history"
  >("list");
  const [amounts, record] = useState<number[]>([]);
  const [phase, guide] = useState<"amount" | "review" | "confirm" | "done">(
    "amount",
  );
  const [mode, start] = useState<1 | -1>(1);
  const balance = amounts.reduce((a, b) => a + b, 0);
  const customer = { id: 1, name: name.trim(), phone: "", balance };
  const paid = amounts.length === 2;
  const back = () => {
    if (screen === "new") go("list");
    else if (screen === "entry" || screen === "history") go("profile");
    else onExit();
  };
  useEffect(() => {
    if (screen === "entry") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [screen, onExit]);
  const credit = mode === 1;
  const tips = [
    ["Add a practice customer", "Tap New customer. Nothing here is saved."],
    [
      "Give them a name",
      "Type a sample name like Ana, then tap Save customer.",
    ],
    ["Record a credit sale", "Tap Add utang to record what they owe."],
    ["Enter the utang", "Tap the ₱100 shortcut or type 100."],
    ["Check the amount", "Tap Review utang to check the new balance."],
    ["Confirm the sale", "Check the name and ₱100 balance, then confirm."],
    ["Utang recorded", "Tap Done to return to the customer."],
    ["Collect a partial payment", "Tap Bayad to record money received."],
    ["Enter the payment", "Tap the ₱40 shortcut or type 40."],
    ["Check what’s left", "Tap Review bayad. The balance should be ₱60."],
    ["Confirm the payment", "Check the ₱40 payment, then confirm."],
    ["Bayad recorded", "Tap Done to see the remaining balance."],
    ["Check the ledger", "Tap Activity to see both transactions."],
    [
      "You’re ready",
      "₱100 minus ₱40 leaves ₱60. Finish to clear this practice ledger.",
    ],
  ];
  const index =
    screen === "list"
      ? 0
      : screen === "new"
        ? 1
        : screen === "history"
          ? 13
          : screen === "profile"
            ? paid
              ? 12
              : amounts.length
                ? 7
                : 2
            : (credit ? 3 : 8) +
              ["amount", "review", "confirm", "done"].indexOf(phase);
  const done = () => go("profile");
  return (
    <SafeAreaView style={s.page}>
      <TourBanner
        step={index + 1}
        total={tips.length}
        title={tips[index][0]}
        hint={tips[index][1]}
        onSkip={onExit}
        onFinish={screen === "history" ? onExit : undefined}
      />
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {screen === "entry" ? (
          <EntryFlow
            mode={mode}
            customer={customer}
            practice={guide}
            onBack={back}
            onDone={done}
            onCustomer={done}
            onSave={(amount) => {
              record((prev) => [...prev, amount]);
              return true;
            }}
          />
        ) : (
          <ScrollView
            key={screen}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.body}
          >
            {screen === "list" ? (
              <>
                <View style={s.line}>
                  <Text style={s.title}>Customers</Text>
                  <NewCustomerButton practice onPress={() => go("new")} />
                </View>
                <View style={[s.field, s.line, { opacity: 0.45 }]}>
                  <Icon name="search" />
                  <Text style={[s.input, { paddingTop: 14 }]}>
                    Search customers
                  </Text>
                </View>
                <Text style={s.sub}>Add your first customer to start.</Text>
              </>
            ) : screen === "new" ? (
              <>
                <Text style={s.title}>New customer</Text>
                <CustomerFields
                  practice
                  name={name}
                  setName={setName}
                  create={done}
                />
              </>
            ) : (
              <>
                <Text style={s.title}>
                  {screen === "history" ? "Activity" : "Customer"}
                </Text>
                <View style={s.row}>
                  <View style={s.avatar}>
                    <Icon name="users" />
                  </View>
                  <Text style={[s.bold, s.flex]}>{customer.name}</Text>
                </View>
                <Text style={s.label}>Remaining balance</Text>
                <Text style={s.amount}>{peso(balance)}</Text>
                {!paid && (
                  <CustomerActions
                    practice
                    pay={amounts.length === 1}
                    start={(sign) => {
                      start(sign);
                      guide("amount");
                      go("entry");
                    }}
                  />
                )}
                {screen === "profile" && <Text style={s.heading}>History</Text>}
                {!amounts.length && (
                  <Text style={s.sub}>No transactions yet.</Text>
                )}
                {amounts
                  .slice()
                  .reverse()
                  .map((a) => (
                    <View key={a} style={s.row}>
                      <Icon name={a > 0 ? "up" : "down"} />
                      <Text style={[s.bold, s.flex]}>
                        {a > 0 ? "Utang" : "Bayad"}
                      </Text>
                      <Text style={s.bold}>
                        {a > 0 ? "+" : ""}
                        {peso(a)}
                      </Text>
                    </View>
                  ))}
              </>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
      {paid && screen === "profile" && (
        <View style={s.nav}>
          {tabs.map((label) => (
            <Pressable
              key={label}
              disabled={label !== "Activity"}
              accessibilityRole="tab"
              onPress={() => go("history")}
              style={[
                s.flex,
                {
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 48,
                  borderRadius: 12,
                },
                label === "Activity" ? focus : { opacity: 0.4 },
              ]}
            >
              <Icon
                name={
                  label === "Home"
                    ? "home"
                    : label === "Customers"
                      ? "users"
                      : label === "Activity"
                        ? "history"
                        : "settings"
                }
              />
              <Text style={s.sub}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}
