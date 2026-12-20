import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AppState,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import TourBanner from "./TourBanner";
import Tutorial from "./Tutorial";
import Dashboard from "./Dashboard";
import EntryFlow from "./EntryFlow";
import { Icon } from "./ui";
import Backup from "./BackupScreen";
import Transaction from "./Transaction";
import { SecurityProvider, SecurityScreen, useSecurity } from "./Security";
import {
  needsTutorial,
  finishTutorial,
  activityQuery,
  peso,
  schema,
} from "./ledger";
import { daily, type Customer, type Entry } from "./activity";

const tabs = ["Home", "Customers", "Activity", "Settings"] as const;
type Tab = (typeof tabs)[number];
type Screen =
  | Tab
  | "Profile"
  | "New"
  | "Entry"
  | "Pick"
  | "Edit"
  | "Details"
  | "Void"
  | "Backup"
  | "Security";
export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider
        databaseName="singil.db"
        onInit={(db) => db.execAsync(schema)}
      >
        <StatusBar style="dark" />
        <SecurityProvider>
          <Ledger />
        </SecurityProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
function Ledger() {
  const { summary } = useSecurity();
  const [entryId, setEntry] = useState(0);
  const db = useSQLiteContext();
  const [tour, setTour] = useState(false);
  const [tutorial, showTutorial] = useState(
    () => !!db.getFirstSync(needsTutorial),
  );
  function exitTutorial() {
    try {
      db.runSync(finishTutorial);
    } catch {
      Alert.alert(
        "Couldn’t save tutorial preference",
        "The guide may appear again next time.",
      );
    }
    showTutorial(false);
  }
  const [revision, refresh] = useState(0);
  const [now, tick] = useState(() => new Date());
  const [stack, setStack] = useState<Screen[]>(["Home"]);
  const screen = stack[stack.length - 1],
    tab = stack[0];
  const push = (next: Screen) => setStack([...stack, next]);
  const root = (next: Tab) => {
    setStack([next]);
    search("");
  };
  const back = () =>
    stack.length > 1 ? setStack(stack.slice(0, -1)) : root("Home");
  const [masked, mask] = useState(false);
  const [query, search] = useState("");
  const [id, select] = useState(0);
  const [mode, setMode] = useState<1 | -1>(1);
  const [name, setName] = useState(""),
    [phone, setPhone] = useState("");
  useEffect(() => {
    const update = () => tick(new Date());
    const timer = setInterval(update, 30000);
    const sub = AppState.addEventListener("change", update);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (tour || tutorial || screen === "Entry" || screen === "Home") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [stack, tutorial, tour]);
  const people = useMemo(
    () =>
      db.getAllSync<Customer>(
        "SELECT * FROM balances ORDER BY balance DESC,name COLLATE NOCASE",
      ),
    [db, revision],
  );
  const entries = useMemo(
    () => db.getAllSync<Entry>(activityQuery),
    [db, revision],
  );
  const person = people.find((p) => p.id === id);
  const pick = screen === "Pick";
  function profile(customer: number) {
    select(customer);
    push("Profile");
  }
  function start(sign: 1 | -1) {
    setMode(sign);
    if (screen === "Profile") push("Entry");
    else {
      search("");
      push("Pick");
    }
  }
  function create() {
    if (!name.trim()) return Alert.alert("Enter a customer name");
    try {
      if (screen === "Edit") {
        db.runSync(
          "UPDATE customers SET name=?,phone=? WHERE id=?",
          name.trim(),
          phone.trim(),
          id,
        );
        refresh((n) => n + 1);
        search("");
        back();
        return;
      }
      const result = db.runSync(
        "INSERT INTO customers(name,phone) VALUES(?,?)",
        name.trim(),
        phone.trim(),
      );
      refresh((n) => n + 1);
      select(result.lastInsertRowId);
      search("");
      setStack([
        ...stack.slice(0, -1),
        stack.at(-2) === "Pick" ? "Entry" : "Profile",
      ]);
    } catch (e) {
      Alert.alert(
        String(e).includes("UNIQUE")
          ? "Customer already exists"
          : "Could not save customer",
      );
    }
  }
  function save(amount: number, note: string) {
    try {
      db.runSync(
        "INSERT INTO entries(customer,amount,note,created) VALUES(?,?,?,?)",
        id,
        amount,
        note,
        Date.now(),
      );
      refresh((n) => n + 1);
      tick(new Date());
      return true;
    } catch {
      Alert.alert("Entry not saved", "Check the balance and try again.");
      return false;
    }
  }
  const cash = (n: number) => (masked ? "••••" : peso(n));
  const addCustomer = (
    <NewCustomerButton
      onPress={() => {
        setName("");
        setPhone("");
        push("New");
      }}
    />
  );
  const header = (title: string) => (
    <View style={s.line}>
      <Pressable accessibilityRole="button" onPress={back} style={s.link}>
        <Icon name="back" />
        <Text style={s.green}>Back</Text>
      </Pressable>
      <Text style={s.heading}>{title}</Text>
    </View>
  );
  function activity(e: Entry) {
    const date = new Date(e.created);
    const stamp =
      date.toDateString() === now.toDateString()
        ? date.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
          })
        : date.toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          });
    const credit = e.amount > 0;
    const kind = e.original ? "Reversal" : credit ? "Utang" : "Bayad";
    return (
      <Pressable
        key={e.id}
        accessibilityRole="button"
        onPress={() => {
          select(e.customer);
          setEntry(e.id);
          push("Details");
        }}
        style={s.row}
      >
        <View style={[s.avatar, credit && { backgroundColor: "#ffebd5" }]}>
          <Icon
            name={credit ? "up" : "down"}
            color={credit ? "#97430d" : "#006753"}
          />
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>{screen === "Profile" ? kind : e.name}</Text>
          <Text style={s.sub}>
            {e.reversal ? "Voided · " : ""}
            {screen === "Profile" ? "" : kind + " · "}
            {stamp}
          </Text>
          {screen === "Profile" && !!e.note && (
            <Text style={s.sub}>{e.note}</Text>
          )}
        </View>
        <Text style={credit ? s.bold : s.green}>
          {credit ? "+" : "−"}
          {cash(Math.abs(e.amount))}
        </Text>
      </Pressable>
    );
  }
  function identity(p: Customer) {
    return (
      <>
        <View style={s.avatar}>
          <Text style={s.green}>
            {p.name
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
              .toUpperCase()}
          </Text>
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>{p.name}</Text>
          {!!p.phone && (
            <Text style={s.sub}>
              {screen === "Profile" ? p.phone : "•••• " + p.phone.slice(-4)}
            </Text>
          )}
        </View>
      </>
    );
  }
  function content() {
    if (screen === "Security") return <SecurityScreen onBack={back} />;
    if (screen === "Backup")
      return (
        <Backup
          onBack={back}
          onRestored={() => {
            refresh((n) => n + 1);
            select(0);
            setEntry(0);
            setName("");
            setPhone("");
            search("");
            tick(new Date());
          }}
        />
      );
    if (screen === "Settings")
      return (
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.title}>Settings</Text>
          <View
            style={{
              backgroundColor: "#003f36",
              padding: 22,
              borderRadius: 22,
              marginVertical: 20,
              gap: 10,
            }}
          >
            <Icon name="receipt" color="#d6f783" size={30} />
            <Text style={[s.title, { color: "white" }]}>Singil</Text>
            <Text style={{ color: "#d1eee4" }}>
              Local ledger · {people.length} customers · {entries.length}{" "}
              entries
            </Text>
          </View>
          <Text style={s.heading}>Data & privacy</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => push("Backup")}
            style={s.row}
          >
            <View style={s.avatar}>
              <Icon name="history" />
            </View>
            <View style={s.flex}>
              <Text style={s.bold}>Backup & restore</Text>
              <Text style={s.sub}>Export or restore a ledger file</Text>
            </View>
            <Icon name="right" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => push("Security")}
            style={s.row}
          >
            <View style={s.avatar}>
              <Icon name="lock" />
            </View>
            <View style={s.flex}>
              <Text style={s.bold}>Security</Text>
              <Text style={s.sub}>{summary}</Text>
            </View>
            <Icon name="right" />
          </Pressable>
          <Text style={s.heading}>Help</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => showTutorial(true)}
            style={s.row}
          >
            <View style={s.avatar}>
              <Icon name="receipt" />
            </View>
            <View style={s.flex}>
              <Text style={s.bold}>Replay introduction</Text>
              <Text style={s.sub}>Learn how balances work</Text>
            </View>
            <Icon name="right" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTour(true)}
            style={s.row}
          >
            <View style={s.avatar}>
              <Icon name="users" />
            </View>
            <View style={s.flex}>
              <Text style={s.bold}>Take a guided tour</Text>
              <Text style={s.sub}>
                Practice adding a customer, utang and bayad
              </Text>
            </View>
            <Icon name="right" />
          </Pressable>
          <Text style={[s.sub, { marginTop: 22 }]}>
            Stored on this device. Keep a private backup before switching phones
            or uninstalling Singil.
          </Text>
        </ScrollView>
      );
    if ((screen === "Details" || screen === "Void") && person) {
      const item = entries.find((e) => e.id === entryId)!;
      return (
        <Transaction
          key={screen}
          entry={item}
          customer={person}
          masked={masked}
          reason={entries.find((e) => e.id === item.reversal)?.note}
          onBack={back}
          onProfile={() =>
            stack.at(-2) === "Profile" ? back() : profile(person.id)
          }
          onAll={() => root("Activity")}
          voiding={screen === "Void"}
          onVoid={() => {
            if (masked)
              Alert.alert(
                "Show amounts to review this void?",
                "Check the balance change before confirming.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Show amounts",
                    onPress: () => {
                      mask(false);
                      push("Void");
                    },
                  },
                ],
              );
            else push("Void");
          }}
          onSaved={() => {
            refresh((n) => n + 1);
            back();
            Alert.alert(
              "Transaction voided",
              "New balance · " + cash(person.balance - item.amount),
            );
          }}
        />
      );
    }

    if (screen === "Entry" && person)
      return (
        <EntryFlow
          customer={person}
          mode={mode}
          onBack={back}
          onSave={save}
          onDone={() => root("Home")}
          onCustomer={() => setStack(["Customers", "Profile"])}
        />
      );
    if (screen === "Customers" || pick) {
      const filtered = people.filter(
        (p) =>
          (!pick || mode === 1 || p.balance > 0) &&
          (p.name + " " + p.phone)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      );
      return (
        <View style={[s.flex, s.body]}>
          {pick ? header(mode === 1 ? "Add utang" : "Record bayad") : null}
          <View style={s.line}>
            <Text style={pick ? s.heading : s.title}>
              {pick ? "Choose customer" : "Customers"}
            </Text>
            {!pick && addCustomer}
          </View>
          <View style={[s.field, s.line]}>
            <Icon name="search" />
            <TextInput
              style={[s.input, s.flex]}
              accessibilityLabel="Search customers"
              placeholder="Search name or last 4 digits"
              value={query}
              onChangeText={search}
            />
          </View>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={filtered}
            keyExtractor={(p) => String(p.id)}
            ListEmptyComponent={
              <Text style={s.sub}>
                {query
                  ? "No matching customers."
                  : pick && mode === -1
                    ? "No outstanding balances."
                    : "Add your first customer to start."}
              </Text>
            }
            ListFooterComponent={pick && mode === 1 ? addCustomer : undefined}
            renderItem={({ item: p }) => (
              <Pressable
                accessibilityRole="button"
                style={s.row}
                onPress={() => {
                  select(p.id);
                  push(pick ? "Entry" : "Profile");
                }}
              >
                {identity(p)}
                <Text style={s.bold}>
                  {p.balance ? cash(p.balance) : "Paid"}
                </Text>
                <Icon name="right" size={17} />
              </Pressable>
            )}
          />
        </View>
      );
    }
    if (screen === "Activity" || (screen === "Profile" && person))
      return (
        <FlatList
          key={screen}
          contentContainerStyle={s.body}
          data={
            screen === "Activity"
              ? entries
              : entries.filter((e) => e.customer === id)
          }
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item }) => activity(item)}
          ListEmptyComponent={<Text style={s.sub}>No transactions yet.</Text>}
          ListHeaderComponent={
            screen === "Activity" || !person ? (
              <Text style={s.title}>Activity</Text>
            ) : (
              <>
                {header("Customer")}
                <View style={s.row}>
                  {identity(person)}
                  <Pressable
                    accessibilityRole="button"
                    style={s.link}
                    onPress={() => {
                      setName(person.name);
                      setPhone(person.phone);
                      push("Edit");
                    }}
                  >
                    <Text style={s.green}>Edit</Text>
                  </Pressable>
                </View>
                <Text style={s.label}>Remaining balance</Text>
                <Text style={s.amount}>{cash(person.balance)}</Text>
                <CustomerActions pay={person.balance > 0} start={start} />
                {person.balance > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    style={s.link}
                    onPress={() =>
                      Share.share({
                        message: `Hi ${person.name}, your remaining balance is ${peso(person.balance)}. Thank you!`,
                      }).catch(() => Alert.alert("Unable to share"))
                    }
                  >
                    <Icon name="receipt" />
                    <Text style={s.green}>Share reminder</Text>
                  </Pressable>
                )}
                <Text style={s.heading}>History</Text>
              </>
            )
          }
        />
      );
    return (
      <ScrollView
        key={screen}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        {screen === "New" || screen === "Edit" ? (
          <>
            {header(screen === "Edit" ? "Edit customer" : "New customer")}
            <CustomerFields
              name={name}
              setName={setName}
              phone={phone}
              setPhone={setPhone}
              editing={screen === "Edit"}
              create={create}
            />
          </>
        ) : (
          <>
            <Dashboard
              total={people.reduce((sum, p) => sum + p.balance, 0)}
              count={people.filter((p) => p.balance).length}
              {...daily(entries, now)}
              now={now}
              masked={masked}
              onToggle={() => mask(!masked)}
              onAdd={() => start(1)}
              onPay={() => start(-1)}
              onAll={() => root("Activity")}
            />
            {entries.slice(0, 3).map(activity)}
            {!entries.length && (
              <>
                <Text style={s.sub}>
                  No transactions yet. Add a customer to record your first
                  utang.
                </Text>
                {addCustomer}
                <Text style={s.sub}>
                  Stored on this device only · No cloud backup
                </Text>
              </>
            )}
          </>
        )}
      </ScrollView>
    );
  }
  if (tour) return <PracticeTour onExit={() => setTour(false)} />;
  if (tutorial)
    return (
      <SafeAreaView style={s.page}>
        <Tutorial
          onExit={exitTutorial}
          onTour={() => {
            exitTutorial();
            setTour(true);
          }}
        />
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {content()}
      </KeyboardAvoidingView>
      <View style={s.nav}>
        {tabs.map((label, i) => {
          const active = label === tab;
          const color = active ? "#005a48" : "#61736e";
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => root(label)}
              style={[s.flex, { alignItems: "center", gap: 4 }]}
            >
              <View style={[s.pill, active && { backgroundColor: "#dff5ad" }]}>
                <Icon
                  name={(["home", "users", "history", "settings"] as const)[i]}
                  color={color}
                />
              </View>
              <Text style={{ fontSize: 12, color, fontWeight: "600" }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: "#f7f8f5" },
  body: { padding: 20, width: "100%", maxWidth: 580, alignSelf: "center" },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  nav: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: "#e4e9e6",
  },
  pill: {
    width: 58,
    height: 31,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderColor: "#e3e9e4",
  },
  avatar: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: "#e3eee7",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -1,
    color: "#132f2b",
  },
  heading: {
    fontSize: 18,
    fontWeight: "700",
    color: "#132f2b",
    marginVertical: 12,
  },
  bold: { fontSize: 15, fontWeight: "600", color: "#132f2b" },
  sub: { fontSize: 13, color: "#61736e", marginTop: 4 },
  green: { fontSize: 14, fontWeight: "700", color: "#006753" },
  label: { marginTop: 20, fontWeight: "600", color: "#132f2b" },
  amount: { fontSize: 34, fontWeight: "700", color: "#132f2b" },
  field: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#d6e1db",
    borderRadius: 14,
    paddingHorizontal: 14,
    marginVertical: 12,
  },
  input: { minHeight: 50, fontSize: 16, color: "#132f2b" },
  link: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44 },
  button: {
    backgroundColor: "#005c4c",
    borderRadius: 16,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  white: { color: "white", fontWeight: "700", fontSize: 15 },
});

function CustomerFields({
  name,
  setName,
  phone,
  setPhone,
  editing,
  create,
  practice = false,
}: {
  name: string;
  setName: (v: string) => void;
  phone?: string;
  setPhone?: (v: string) => void;
  editing?: boolean;
  create: () => void;
  practice?: boolean;
}) {
  return (
    <>
      <Text style={s.label}>Customer name</Text>
      <TextInput
        autoFocus
        style={[s.field, s.input, practice && !name.trim() && focus]}
        placeholder="Full name"
        maxLength={80}
        value={name}
        onChangeText={setName}
      />
      {!practice && (
        <>
          <Text style={s.label}>Phone number (optional)</Text>
          <TextInput
            style={[s.field, s.input]}
            keyboardType="phone-pad"
            placeholder="09…"
            maxLength={30}
            value={phone}
            onChangeText={setPhone}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        style={[s.button, practice && !!name.trim() && focus]}
        disabled={practice && !name.trim()}
        onPress={create}
      >
        <Text style={s.white}>
          {editing ? "Save changes" : "Save customer"}
        </Text>
      </Pressable>
    </>
  );
}
function CustomerActions({
  pay,
  start,
  practice = false,
}: {
  pay: boolean;
  start: (mode: 1 | -1) => void;
  practice?: boolean;
}) {
  return (
    <View style={[s.line, { marginVertical: 15 }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => start(1)}
        disabled={practice && pay}
        style={[s.button, s.flex, practice && (pay ? { opacity: 0.4 } : focus)]}
      >
        <Icon name="plus" color="white" />
        <Text style={s.white}>Add utang</Text>
      </Pressable>
      {pay && (
        <Pressable
          accessibilityRole="button"
          onPress={() => start(-1)}
          style={[
            s.button,
            s.flex,
            { backgroundColor: "#d6f783" },
            practice && focus,
          ]}
        >
          <Icon name="down" />
          <Text style={s.bold}>Bayad</Text>
        </Pressable>
      )}
    </View>
  );
}

const focus = { outlineWidth: 3, outlineColor: "#88bd36", outlineOffset: 2 };
function NewCustomerButton({
  onPress,
  practice = false,
}: {
  onPress: () => void;
  practice?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={[
        s.link,
        practice && {
          ...focus,
          backgroundColor: "#e9fac9",
          paddingHorizontal: 14,
          borderRadius: 12,
        },
      ]}
      onPress={onPress}
    >
      <Icon name="plus" />
      <Text style={s.green}>New customer</Text>
    </Pressable>
  );
}

// Practice deliberately has no database handle or live ledger callbacks.
function PracticeTour({ onExit }: { onExit: () => void }) {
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
