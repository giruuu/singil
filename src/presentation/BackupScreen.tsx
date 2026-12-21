import { useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { BackupData } from "../domain/backup";
import type { BackupFiles, LedgerService } from "../application/ledger";
import { Icon } from "./ui";
type Counts = { customers: number; entries: number };
function CountsPanel({ customers, entries }: Counts) {
  return (
    <View style={[s.panel, s.row]}>
      <View style={s.column}>
        <View style={s.label}>
          <Icon name="users" size={17} />
          <Text style={s.small}>Customers</Text>
        </View>
        <Text style={s.title}>{customers}</Text>
      </View>
      <View style={s.column}>
        <View style={s.label}>
          <Icon name="history" size={17} />
          <Text style={s.small}>Transactions</Text>
        </View>
        <Text style={s.title}>{entries}</Text>
      </View>
    </View>
  );
}

export default function Backup({
  ledger,
  files,
  counts,
  onBack,
  onRestored,
}: {
  ledger: LedgerService;
  files: BackupFiles;
  counts: Counts;
  onBack: () => void;
  onRestored: () => void;
}) {
  const [preview, setPreview] = useState<BackupData>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const cancel = () => {
    setPreview(undefined);
  };

  function back() {
    if (!pending.current) preview ? cancel() : onBack();
    return true;
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [back]);

  async function share() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await files.share(ledger.backup());
    } catch {
      Alert.alert(
        "Couldn’t share backup",
        "Check available storage and try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function pick() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      setPreview(await files.pick());
    } catch {
      Alert.alert(
        "Couldn’t open backup",
        "Choose a valid Singil JSON backup. Your records haven’t changed.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function confirm(data: BackupData) {
    Alert.alert(
      "Replace all current records?",
      "Changes since this backup will be lost. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Replace", style: "destructive", onPress: () => restore(data) },
      ],
    );
  }

  function restore(data: BackupData) {
    try {
      ledger.restore(data);
    } catch {
      Alert.alert("Restore failed", "Your current records were kept.");
      return;
    }
    cancel();
    onRestored();
    Alert.alert("Backup restored");
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <View style={s.label}>
        <Pressable
          accessibilityLabel="Back"
          accessibilityRole="button"
          disabled={busy}
          onPress={back}
          style={s.back}
        >
          <Icon name="back" />
        </Pressable>
        <Text style={s.title}>
          {preview ? "Restore backup" : "Backup & restore"}
        </Text>
      </View>
      {preview ? (
        <>
          <Text style={s.heading}>Saved backup</Text>
          <Text style={s.small}>
            {new Date(preview.savedAt).toLocaleString()}
          </Text>
          <CountsPanel
            customers={preview.customers.length}
            entries={preview.entries.length}
          />
        </>
      ) : (
        <View style={s.panel}>
          <View style={s.row}>
            <Text style={s.heading}>Local backup</Text>
            <View style={s.badge}>
              <Icon name="history" />
            </View>
          </View>
          <Text style={s.small}>
            Save the JSON file somewhere private. It’s unencrypted and includes
            customer names, phone numbers and transaction history.
          </Text>
        </View>
      )}
      <Text style={s.heading}>Current records</Text>
      <CountsPanel {...counts} />
      {preview ? (
        <>
          <Text style={s.small}>
            This will replace all current customers and transactions with the
            saved copy. Changes since the backup will be lost.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={[s.button, s.danger]}
            onPress={() => confirm(preview)}
          >
            <Text style={s.action}>Replace records & restore</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={s.cancel}
            onPress={cancel}
          >
            <Text style={s.heading}>Cancel</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            style={s.button}
            disabled={busy}
            onPress={share}
          >
            <Text style={s.action}>
              {busy ? "Please wait…" : "Create backup"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[s.row, s.panel]}
            onPress={pick}
          >
            <Icon name="history" />
            <View style={s.column}>
              <Text style={s.heading}>Restore backup</Text>
              <Text style={s.small}>Preview saved records first</Text>
            </View>
            <Icon name="right" />
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f7f8f5" },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  label: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  title: { fontSize: 23, fontWeight: "800", color: "#142f28" },
  heading: { fontSize: 17, fontWeight: "700", color: "#143a30" },
  small: { fontSize: 14, lineHeight: 21, color: "#52665e" },
  panel: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: "#e2e9e4",
  },
  column: { flex: 1, gap: 5 },
  badge: { backgroundColor: "#d6f783", padding: 10, borderRadius: 22 },
  back: { width: 44, height: 44, justifyContent: "center" },
  button: {
    alignItems: "center",
    backgroundColor: "#005c4c",
    borderRadius: 16,
    padding: 17,
  },
  action: { fontSize: 16, color: "white", fontWeight: "700" },
  danger: { backgroundColor: "#ad342f" },
  cancel: { alignItems: "center", padding: 12 },
});
