import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import { Icon } from "./ui";
import {
  readBackup,
  restoreBackup,
  validateBackup,
  type BackupData,
} from "./backup";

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
  onBack,
  onRestored,
}: {
  onBack: () => void;
  onRestored: () => void;
}) {
  const db = useSQLiteContext();
  const [preview, setPreview] = useState<BackupData>();
  const [busy, setBusy] = useState(false);
  const counts = db.getFirstSync<Counts>(
    "SELECT (SELECT count(*) FROM customers) customers, (SELECT count(*) FROM entries) entries",
  )!;
  const [confirming, ask] = useState(false);
  const cancel = () => {
    ask(false);
    setPreview(undefined);
  };

  async function share() {
    let file: File | undefined;
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("File sharing is unavailable on this device.");
        return;
      }
      const data = readBackup(db);
      file = new File(Paths.cache, "Singil-" + data.savedAt + ".json");
      file.create();
      file.write(JSON.stringify(data));
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        UTI: "public.json",
        dialogTitle: "Save Singil backup",
      });
    } catch {
      Alert.alert(
        "Couldn’t share backup",
        "Check available storage and try again.",
      );
    } finally {
      // Android recipients may still be reading the shared URI at this point.
      if (Platform.OS === "ios") {
        try {
          if (file?.exists) file.delete();
        } catch {
          /* temporary cache */
        }
      }
      setBusy(false);
    }
  }

  async function pick() {
    setBusy(true);
    try {
      const result = await Picker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ["application/json", "text/plain"],
      });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      try {
        setPreview(validateBackup(JSON.parse(await file.text())));
      } finally {
        // Remove only the picker’s temporary copy.
        if (
          file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/") &&
          file.exists
        )
          try {
            file.delete();
          } catch {
            // Cache cleanup failure does not invalidate a preview.
          }
      }
    } catch {
      Alert.alert(
        "Couldn’t open backup",
        "Choose a valid Singil JSON backup. Your records haven’t changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  function confirm(data: BackupData) {
    if (!confirming) {
      ask(true);
      return;
    }
    ask(false);
    try {
      restoreBackup(db, data);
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
          onPress={preview ? cancel : onBack}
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
          {confirming && (
            <Text style={s.heading}>Replace all current records?</Text>
          )}
          <Pressable
            accessibilityRole="button"
            style={[s.button, s.danger]}
            onPress={() => confirm(preview)}
          >
            <Text style={s.action}>
              {confirming
                ? "Confirm replacement · cannot undo"
                : "Replace records & restore"}
            </Text>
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
