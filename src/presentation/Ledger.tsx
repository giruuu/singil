import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SectionList,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Tutorial from "./Tutorial";
import Dashboard from "./Dashboard";
import EntryFlow from "./EntryFlow";
import { BalanceCard, Icon, ScreenHeader, slice, Tap } from "./ui";
import { dayLabel, shortDate } from "./dates";
import Backup from "./BackupScreen";
import Transaction from "./Transaction";
import { SecurityScreen, useBackHandler, useSecurity } from "./Security";
import { peso } from "../domain/money";
import type { LedgerService, BackupFiles } from "../application/ledger";
import PracticeTour from "./PracticeTour";
import Settings from "./Settings";
import {
  CustomerFields,
  CustomerActions,
  NewCustomerButton,
} from "./CustomerControls";
import { colors, s, tabs } from "./styles";
import { backupDue } from "../domain/backup";
import { byDay, daily, type Customer, type Entry } from "../domain/activity";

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
export default function Ledger({
  ledger,
  files,
}: {
  ledger: LedgerService;
  files: BackupFiles;
}) {
  const { summary } = useSecurity();
  const [entryId, setEntry] = useState(0);

  const [tour, setTour] = useState(false);
  const [tutorial, showTutorial] = useState(() => ledger.needsIntroduction());
  function exitTutorial() {
    try {
      ledger.finishIntroduction();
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
  const [masked, setMasked] = useState(() => ledger.amountsHidden());
  function mask(hidden: boolean) {
    setMasked(hidden);
    try {
      ledger.setAmountsHidden(hidden);
    } catch {
      Alert.alert(
        "Couldn’t save this setting",
        "It may change back the next time Singil opens.",
      );
    }
  }
  const sharing = useRef(false);
  const [query, search] = useState("");
  const [id, select] = useState(0);
  const [mode, setMode] = useState<1 | -1>(1);
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [nameError, setNameError] = useState("");
  useEffect(() => {
    const update = () => tick(new Date());
    const timer = setInterval(update, 30000);
    const sub = AppState.addEventListener("change", update);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  useBackHandler(
    back,
    !tour && !tutorial && !["Entry", "Backup", "Home"].includes(screen),
  );
  const people = useMemo(() => ledger.customers(), [ledger, revision]);
  const { count, last } = useMemo(
    () => ({ count: ledger.entryCount(), last: ledger.lastBackup() }),
    [ledger, revision],
  );
  const lastBackup = last
    ? "Last backup · " + shortDate(last.saved, now)
    : "No backup yet";
  const added = count - (last?.entries ?? 0);
  const reminder = backupDue(count, last, now.getTime())
    ? last
      ? {
          title: "Time for a new backup",
          text: `${added} new ${added === 1 ? "entry" : "entries"} since ${shortDate(last.saved, now)}.`,
        }
      : {
          title: "Back up your records",
          text: "They’re only on this phone. Save a copy in case it’s lost.",
        }
    : undefined;
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const entries = useMemo(() => {
    if (screen === "Home") return ledger.homeEntries(dayStart);
    if (screen === "Activity") return ledger.entries();
    if (["Profile", "Details", "Void"].includes(screen)) return ledger.entries(id);
    return [];
  }, [ledger, revision, screen, id, dayStart]);
  const days = useMemo(() => byDay(entries), [entries]);
  const person = people.find((p) => p.id === id);
  const pick = screen === "Pick";
  function profile(customer: number) {
    select(customer);
    push("Profile");
  }
  function start(sign: 1 | -1) {
    function proceed() {
      setMode(sign);
      if (screen === "Profile") push("Entry");
      else {
        search("");
        push("Pick");
      }
    }
    if (!masked) return proceed();
    Alert.alert(
      "Show amounts for this entry?",
      "You’ll see the customer’s balance while recording the transaction.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Continue", onPress: proceed },
      ],
    );
  }
  function create() {
    if (!name.trim()) return setNameError("Enter a customer name.");
    try {
      if (screen === "Edit") {
        ledger.update(id, name, phone);
        refresh((n) => n + 1);
        search("");
        back();
        return;
      }
      const customerId = ledger.create(name, phone);
      refresh((n) => n + 1);
      select(customerId);
      search("");
      setStack([
        ...stack.slice(0, -1),
        stack.at(-2) === "Pick" ? "Entry" : "Profile",
      ]);
    } catch (e) {
      if (String(e).includes("UNIQUE"))
        setNameError(
          "This customer already exists. Change the name or phone number.",
        );
      else Alert.alert("Could not save customer");
    }
  }
  function save(amount: number, note: string) {
    try {
      ledger.post(id, amount, note);
      refresh((n) => n + 1);
      tick(new Date());
      return true;
    } catch (error) {
      Alert.alert(
        "Entry not saved",
        /Invalid balance|Invalid transaction/.test(String(error))
          ? "Check the amount, balance and note before trying again."
          : "Couldn’t save to this device. Check available storage and try again.",
      );
      return false;
    }
  }
  function shareReminder(customer: Customer) {
    async function share() {
      if (sharing.current) return;
      sharing.current = true;
      try {
        await Share.share({
          message: `Hi ${customer.name}, your remaining balance is ${peso(customer.balance)}. Thank you!`,
        });
      } catch {
        Alert.alert("Unable to share");
      } finally {
        sharing.current = false;
      }
    }
    if (!masked) return share();
    Alert.alert(
      "Show balance in reminder?",
      "The share sheet will show the customer’s name and balance.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Continue", onPress: share },
      ],
    );
  }
  const cash = (n: number) => (masked ? "••••" : peso(n));
  function openForm(form: "New" | "Edit", name = "", phone = "") {
    setName(name);
    setPhone(phone);
    setNameError("");
    push(form);
  }
  const addCustomer = <NewCustomerButton onPress={() => openForm("New")} />;
  const header = (title: string) => <ScreenHeader title={title} onBack={back} />;
  function activity(e: Entry, index: number, rows: number, dated = false) {
    const date = new Date(e.created);
    const stamp =
      !dated || date.toDateString() === now.toDateString()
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
      <Tap
        key={e.id}
        onPress={() => {
          select(e.customer);
          setEntry(e.id);
          push("Details");
        }}
        style={[s.row, slice(index, rows)]}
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
      </Tap>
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
    if (screen === "Security") return <SecurityScreen onBack={back} onBackup={() => push("Backup")} />;
    if (screen === "Backup")
      return (
        <Backup
          ledger={ledger}
          files={files}
          counts={{ customers: people.length, entries: count }}
          last={lastBackup}
          onSaved={() => refresh((n) => n + 1)}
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
        <Settings
          customers={people.length}
          transactions={count}
          push={push}
          summary={summary}
          backup={lastBackup}
          intro={() => showTutorial(true)}
          tour={() => setTour(true)}
        />
      );
    if ((screen === "Details" || screen === "Void") && person) {
      const item = entries.find((e) => e.id === entryId)!;
      return (
        <Transaction
          reverse={ledger.reverse}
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
      const typed = query.trim();
      // Someone paid up isn’t missing, so Bayad never offers a new customer.
      const suggest = !filtered.length && /\p{L}/u.test(typed) && (!pick || mode === 1);
      return (
        <View style={[s.flex, s.body, { paddingBottom: 0 }]}>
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
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={search}
            />
          </View>
          <FlatList
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 20 }}
            data={filtered}
            keyExtractor={(p) => String(p.id)}
            ListEmptyComponent={
              <View style={[s.panel, { gap: 12 }]}>
                <Text style={s.hint}>
                  {typed
                    ? pick && mode === -1
                      ? "No matching customers with a balance."
                      : "No matching customers."
                    : pick && mode === -1
                      ? "No outstanding balances."
                      : "Add your first customer to start."}
                </Text>
                {suggest && (
                  <Tap
                    style={[s.button, s.secondary]}
                    onPress={() => openForm("New", typed.slice(0, 80))}
                  >
                    <Icon name="plus" />
                    <Text style={s.secondaryText}>Add “{typed}”</Text>
                  </Tap>
                )}
              </View>
            }
            ListFooterComponent={
              pick && mode === 1 && !suggest ? addCustomer : undefined
            }
            renderItem={({ item: p, index }) => (
              <Tap
                style={[s.row, slice(index, filtered.length)]}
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
              </Tap>
            )}
          />
        </View>
      );
    }
    if (screen === "Activity" || (screen === "Profile" && person))
      return (
        <SectionList
          key={screen}
          contentContainerStyle={s.body}
          stickySectionHeadersEnabled={false}
          sections={days}
          keyExtractor={(e) => String(e.id)}
          renderSectionHeader={({ section }) => (
            <Text
              accessibilityRole="header"
              style={[s.bold, { marginTop: 16, marginBottom: 8 }]}
            >
              {dayLabel(section.day, now)}
            </Text>
          )}
          renderItem={({ item, index, section }) =>
            activity(item, index, section.data.length)
          }
          ListEmptyComponent={
            <View style={[s.panel, { marginTop: 12 }]}>
              <Text style={s.hint}>No transactions yet.</Text>
            </View>
          }
          ListHeaderComponent={
            screen === "Activity" || !person ? (
              <Text style={s.title}>Activity</Text>
            ) : (
              <>
                {header("Customer")}
                <View style={[s.row, { borderBottomWidth: 0, paddingTop: 0 }]}>
                  {identity(person)}
                  <Tap
                    style={s.link}
                    onPress={() => openForm("Edit", person.name, person.phone)}
                  >
                    <Text style={s.green}>Edit</Text>
                  </Tap>
                </View>
                <BalanceCard
                  label="Remaining balance"
                  amount={person.balance}
                  masked={masked}
                />
                <CustomerActions pay={person.balance > 0} start={start} />
                {person.balance > 0 && (
                  <Tap
                    style={[s.button, s.secondary]}
                    onPress={() => shareReminder(person)}
                  >
                    <Icon name="share" />
                    <Text style={s.secondaryText}>Share reminder</Text>
                  </Tap>
                )}
                <Text
                  accessibilityRole="header"
                  style={[s.heading, { marginTop: 20, marginBottom: 0 }]}
                >
                  History
                </Text>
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
              setName={(v) => {
                setName(v);
                setNameError("");
              }}
              phone={phone}
              setPhone={(v) => {
                setPhone(v);
                setNameError("");
              }}
              error={nameError}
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
              backup={reminder}
              onBackup={() => push("Backup")}
            />
            {entries
              .slice(0, 3)
              .map((e, i, shown) => activity(e, i, shown.length, true))}
            {!entries.length && (
              <View style={s.panel}>
                <Text style={s.hint}>
                  No transactions yet. Add a customer to record your first
                  utang.
                </Text>
                {addCustomer}
                <Text style={s.sub}>
                  Stored on this device only · No cloud backup
                </Text>
              </View>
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
      {/* A stray tab tap would discard an unfinished entry. */}
      {screen !== "Entry" && (
        <View style={s.nav}>
          {tabs.map((label, i) => {
            const active = label === tab;
            const color = active ? "#005a48" : colors.muted;
            return (
              <Tap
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
              </Tap>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
}
