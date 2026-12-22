import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DuplicateCustomerError, LedgerRuleError } from "../application/errors";
import type { BackupFiles, LedgerService } from "../application/ledger";
import type { PreferencesService } from "../application/preferences";
import { daily, type Customer, type Entry } from "../domain/activity";
import { outstanding } from "../domain/customers";
import { peso } from "../domain/money";
import Backup from "./BackupScreen";
import { backupReminder, lastBackupText } from "./backupText";
import { CustomerFields } from "./CustomerControls";
import CustomersScreen from "./CustomersScreen";
import Dashboard from "./Dashboard";
import EntryFlow from "./EntryFlow";
import { ActivityScreen, ProfileScreen } from "./HistoryScreen";
import { useLayout } from "./layout";
import { Appear } from "./motion";
import Navigation, { type Tab } from "./Navigation";
import PracticeTour from "./PracticeTour";
import { SecurityScreen, useBackHandler, useSecurity } from "./Security";
import Settings from "./Settings";
import { tabs, useCommon } from "./styles";
import Transaction from "./Transaction";
import Tutorial from "./Tutorial";
import { ScreenHeader } from "./ui";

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
  preferences,
  files,
}: {
  ledger: LedgerService;
  preferences: PreferencesService;
  files: BackupFiles;
}) {
  const s = useCommon();
  const { rail } = useLayout();
  const { summary } = useSecurity();
  const [entryId, setEntry] = useState(0);

  const [tour, setTour] = useState(false);
  const [tutorial, showTutorial] = useState(() =>
    preferences.needsIntroduction(),
  );
  function exitTutorial() {
    try {
      preferences.finishIntroduction();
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
    tab = tabs.find((name) => name === stack[0]) ?? "Home";
  const push = (next: Screen) => setStack([...stack, next]);
  const root = (next: Tab) => {
    setStack([next]);
    search("");
  };
  const back = () =>
    stack.length > 1 ? setStack(stack.slice(0, -1)) : root("Home");
  const [masked, setMasked] = useState(() => preferences.amountsHidden());
  function mask(hidden: boolean) {
    setMasked(hidden);
    try {
      preferences.setAmountsHidden(hidden);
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
  const lastBackup = lastBackupText(last, now);
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const entries = useMemo(() => {
    if (screen === "Home") return ledger.homeEntries(dayStart);
    if (screen === "Activity") return ledger.entries();
    if (["Profile", "Details", "Void"].includes(screen))
      return ledger.entries(id);
    return [];
  }, [ledger, revision, screen, id, dayStart]);
  const person = people.find((p) => p.id === id);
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
      if (e instanceof DuplicateCustomerError)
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
        error instanceof LedgerRuleError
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
  function open(entry: Entry) {
    select(entry.customer);
    setEntry(entry.id);
    push("Details");
  }
  function content() {
    if (screen === "Security")
      return <SecurityScreen onBack={back} onBackup={() => push("Backup")} />;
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
    if (screen === "Customers" || screen === "Pick")
      return (
        <CustomersScreen
          customers={people}
          query={query}
          onQuery={search}
          masked={masked}
          picking={
            screen === "Pick" ? (mode === 1 ? "utang" : "bayad") : undefined
          }
          onBack={back}
          onSelect={(customer) => {
            select(customer.id);
            push(screen === "Pick" ? "Entry" : "Profile");
          }}
          onNew={(name) => openForm("New", name)}
        />
      );
    if (screen === "Profile" && person)
      return (
        <ProfileScreen
          customer={person}
          entries={entries}
          now={now}
          masked={masked}
          onOpen={open}
          onBack={back}
          onEdit={() => openForm("Edit", person.name, person.phone)}
          onStart={start}
          onShare={() => shareReminder(person)}
        />
      );
    if (screen === "Activity")
      return (
        <ActivityScreen
          entries={entries}
          now={now}
          masked={masked}
          onOpen={open}
        />
      );
    if (screen === "New" || screen === "Edit")
      return (
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader
            title={screen === "Edit" ? "Edit customer" : "New customer"}
            onBack={back}
          />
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
        </ScrollView>
      );
    return (
      <Dashboard
        {...outstanding(people)}
        {...daily(entries, now)}
        now={now}
        masked={masked}
        onToggle={() => mask(!masked)}
        onAdd={() => start(1)}
        onPay={() => start(-1)}
        onAll={() => root("Activity")}
        recent={entries.slice(0, 3)}
        onOpen={open}
        onNew={() => openForm("New")}
        backup={backupReminder(count, last, now)}
        onBackup={() => push("Backup")}
      />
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
  // Keys keep a half-typed entry when turning the phone moves the tabs.
  const parts = [
    <KeyboardAvoidingView
      key="content"
      style={s.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Appear key={screen} style={s.flex}>
        {content()}
      </Appear>
    </KeyboardAvoidingView>,
    // A stray tab tap would discard an unfinished entry.
    screen !== "Entry" && (
      <Navigation key="tabs" tab={tab} rail={rail} onTab={root} />
    ),
  ];
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.flex, rail && { flexDirection: "row" }]}>
        {rail ? parts.reverse() : parts}
      </View>
    </SafeAreaView>
  );
}
