import { commonStyles, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { useRef, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import type { BackupData, BackupRecord } from "../domain/backup";
import type { BackupFiles, LedgerService } from "../application/ledger";
import { Icon, ScreenHeader, Tap } from "./ui";
import { useBackHandler } from "./Security";
type Counts = { customers: number; entries: number };
function CountsPanel({ customers, entries }: Counts) {
  const s = useStyles();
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
  last,
  onBack,
  onSaved,
  onRestored,
}: {
  ledger: LedgerService;
  files: BackupFiles;
  counts: Counts;
  /** When the last confirmed backup was made, ready to show. */
  last: string;
  onBack: () => void;
  onSaved: () => void;
  onRestored: () => void;
}) {
  const s = useStyles();
  const common = useCommon();
  const c = useTheme().colors;
  const [preview, setPreview] = useState<BackupData>();
  const [busy, setBusy] = useState(false);
  // Closing the share sheet doesn’t prove a file was saved, so ask first.
  const [unconfirmed, setUnconfirmed] = useState<BackupRecord>();
  const scroll = useRef<ScrollViewInstance>(null);
  const pending = useRef(false);
  const cancel = () => {
    setPreview(undefined);
  };

  function back() {
    if (!pending.current) preview ? cancel() : onBack();
  }
  useBackHandler(back);

  async function share() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const data = ledger.backup();
      await files.share(data);
      setUnconfirmed({ saved: data.savedAt, entries: data.entries.length });
      // The question replaces the top card, so it always starts on screen.
      scroll.current?.scrollTo({ y: 0, animated: false });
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

  function confirmSaved(record: BackupRecord) {
    try {
      ledger.recordBackup(record);
    } catch {
      Alert.alert(
        "Couldn’t save the backup date",
        "Your backup file isn’t affected. Check available storage and try again.",
      );
      return;
    }
    setUnconfirmed(undefined);
    onSaved();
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
    setUnconfirmed(undefined);
    onRestored();
    Alert.alert("Backup restored");
  }

  return (
    <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.content}>
      <ScreenHeader
        title={preview ? "Restore backup" : "Backup & restore"}
        onBack={back}
        disabled={busy}
      />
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
      ) : unconfirmed ? (
        <View
          style={[s.panel, { borderColor: c.green, borderWidth: 2 }]}
          accessibilityLiveRegion="polite"
        >
          <Text style={s.heading} accessibilityRole="header">
            Did you save the backup file?
          </Text>
          <Text style={s.small}>
            Check that it’s in a private place you can open later.
          </Text>
          <Tap style={s.button} onPress={() => confirmSaved(unconfirmed)}>
            <Text style={s.action}>Yes, I saved it</Text>
          </Tap>
          <Tap
            style={[s.button, common.secondary]}
            onPress={() => setUnconfirmed(undefined)}
          >
            <Text style={common.secondaryText}>No, not yet</Text>
          </Tap>
        </View>
      ) : (
        <View style={s.panel}>
          <View style={s.row}>
            <View style={s.column}>
              <Text style={s.heading}>Local backup</Text>
              <Text style={[s.small, { color: c.ink, fontWeight: "600" }]}>
                {last}
              </Text>
            </View>
            <View style={s.badge}>
              <Icon name="history" color={c.onLime} />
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
          <Tap style={[s.button, s.danger]} onPress={() => confirm(preview)}>
            <Text style={s.action}>Replace records & restore</Text>
          </Tap>
          <Tap style={s.cancel} onPress={cancel}>
            <Text style={s.heading}>Cancel</Text>
          </Tap>
        </>
      ) : (
        <>
          <Tap
            style={[s.button, busy && common.disabled]}
            disabled={busy}
            onPress={share}
          >
            <Text style={s.action}>
              {busy ? "Please wait…" : "Create backup"}
            </Text>
          </Tap>
          <Tap
            disabled={busy}
            style={[s.row, s.panel, busy && common.disabled]}
            onPress={pick}
          >
            <Icon name="history" />
            <View style={s.column}>
              <Text style={s.heading}>Restore backup</Text>
              <Text style={s.small}>Preview saved records first</Text>
            </View>
            <Icon name="right" />
          </Tap>
        </>
      )}
    </ScrollView>
  );
}
const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: c.bg },
    content: { ...common.body, gap: 16, paddingBottom: 40 },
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
    title: { fontSize: 23, fontWeight: "800", color: c.ink },
    heading: { fontSize: 18, fontWeight: "700", color: c.ink },
    small: { fontSize: 14, lineHeight: 21, color: c.muted },
    panel: { ...common.panel, gap: 12 },
    column: { flex: 1, gap: 5 },
    badge: { backgroundColor: c.lime, padding: 10, borderRadius: 22 },
    button: common.button,
    action: common.white,
    danger: common.danger,
    cancel: { alignItems: "center", justifyContent: "center", minHeight: 48 },
  });
});
