import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { daily, type Customer, type Entry } from "../domain/activity";
import { outstanding } from "../domain/customers";
import CustomersScreen from "./CustomersScreen";
import Dashboard from "./Dashboard";
import EntryFlow from "./EntryFlow";
import { ProfileScreen } from "./HistoryScreen";
import { useLayout } from "./layout";
import { Appear } from "./motion";
import Navigation from "./Navigation";
import Showcase, { type ShowcaseStep } from "./Showcase";
import { useCommon } from "./styles";

type Step = ShowcaseStep & {
  screen: "home" | "customers" | "profile" | "amount" | "review";
  /** How many of Ana’s two example entries exist by now. */
  posted: 0 | 1 | 2;
};
const steps: Step[] = [
  {
    screen: "home",
    posted: 0,
    spot: "total",
    title: "What you’re owed",
    text: "This adds up every unpaid balance. Tap the eye to hide amounts when someone is looking.",
  },
  {
    screen: "customers",
    posted: 0,
    spot: "newCustomer",
    title: "Add your customers",
    text: "A name is enough. The phone number is optional.",
  },
  {
    screen: "profile",
    posted: 0,
    spot: "utang",
    title: "Someone buys on credit",
    text: "Open the customer and tap Add utang. You can also start from Home.",
  },
  {
    screen: "amount",
    posted: 0,
    spot: "amount",
    title: "Enter how much",
    text: "Type the amount or tap a shortcut. You’ll see the new balance as you go.",
  },
  {
    screen: "review",
    posted: 0,
    spot: "confirm",
    fixed: true,
    title: "Check, then confirm",
    text: "Nothing is saved until you tap this.",
  },
  {
    screen: "profile",
    posted: 1,
    spot: "bayad",
    title: "When they pay",
    text: "Tap Bayad and record any amount, up to the full balance.",
  },
  {
    screen: "profile",
    posted: 2,
    spot: "balance",
    title: "See what’s left",
    text: "Ana paid ₱40 of the ₱100, so ₱60 remains. Every entry is under History. Open one to void a mistake.",
  },
  {
    screen: "home",
    posted: 2,
    spot: "settings",
    fixed: true,
    title: "Keep your records safe",
    text: "They’re only on this phone. Make a backup and set a PIN in Settings.",
  },
];

const nothing = () => {};
/** The example shop. The tour has no access to the real ledger. */
function example(posted: number, now: Date) {
  const ana = { id: 1, name: "Ana Reyes", phone: "" };
  const liza = { id: 2, name: "Liza Tan", phone: "" };
  const entry = (
    id: number,
    who: { id: number; name: string },
    amount: number,
    note: string,
  ): Entry => ({
    id,
    customer: who.id,
    name: who.name,
    created: now.getTime(),
    note,
    amount,
  });
  const entries = [
    entry(3, ana, -4000, ""),
    entry(2, ana, 10000, "Bigas"),
    entry(1, liza, 25000, ""),
  ].slice(2 - posted);
  const customers: Customer[] = [ana, liza].map((who) => ({
    ...who,
    balance: entries.reduce(
      (sum, e) => sum + (e.customer === who.id ? e.amount : 0),
      0,
    ),
  }));
  return { customers, entries };
}

export default function PracticeTour({ onExit }: { onExit: () => void }) {
  const s = useCommon();
  const { rail } = useLayout();
  const [now] = useState(() => new Date());
  const [index, setIndex] = useState(0);
  const { screen, posted } = steps[index];
  const { customers, entries } = example(posted, now);
  const ana = customers[0];
  const entering = screen === "amount" || screen === "review";

  const content = {
    home: () => (
      <Dashboard
        {...outstanding(customers)}
        {...daily(entries, now)}
        now={now}
        masked={false}
        recent={entries}
        onToggle={nothing}
        onAdd={nothing}
        onPay={nothing}
        onAll={nothing}
        onOpen={nothing}
        onNew={nothing}
        onBackup={nothing}
      />
    ),
    customers: () => (
      <CustomersScreen
        customers={customers}
        query=""
        masked={false}
        onQuery={nothing}
        onBack={nothing}
        onSelect={nothing}
        onNew={nothing}
      />
    ),
    profile: () => (
      <ProfileScreen
        customer={ana}
        entries={entries.filter((e) => e.customer === ana.id)}
        now={now}
        masked={false}
        onOpen={nothing}
        onBack={nothing}
        onEdit={nothing}
        onStart={nothing}
        onShare={nothing}
      />
    ),
    amount: () => flow("edit"),
    review: () => flow("review"),
  }[screen];
  const flow = (stage: "edit" | "review") => (
    <EntryFlow
      customer={ana}
      mode={1}
      example={{ amount: 10000, stage }}
      onBack={nothing}
      onSave={() => false}
      onDone={nothing}
      onCustomer={nothing}
    />
  );
  const parts = [
    <Appear key={screen} style={s.flex}>
      {content()}
    </Appear>,
    !entering && (
      <Navigation
        key="tabs"
        tab={screen === "home" ? "Home" : "Customers"}
        rail={rail}
        onTab={nothing}
      />
    ),
  ];
  return (
    <Showcase steps={steps} index={index} onIndex={setIndex} onExit={onExit}>
      <SafeAreaView style={s.page}>
        <View style={[s.flex, rail && { flexDirection: "row" }]}>
          {rail ? parts.reverse() : parts}
        </View>
      </SafeAreaView>
    </Showcase>
  );
}
