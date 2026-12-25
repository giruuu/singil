import { useRef, useState } from "react";
import { Alert, Text, View, type ScrollViewInstance } from "react-native";
import type { BackupFiles, LedgerService } from "../application/ledger";
import type { BackupData, BackupRecord } from "../domain/backup";
import { dateTime } from "./dates";
import Screen from "./Screen";
import { useBackHandler } from "./Security";
import { useCommon } from "./styles";
import { useTheme } from "./theme";
import {
  Button,
  IconCircle,
  ListRow,
  Notice,
  SectionHeading,
  Stats,
} from "./ui";

type Counts = { customers: number; entries: number };
const Records = ({ customers, entries }: Counts) => (
  <Stats
    items={[
      { icon: "users", label: "Customers", value: String(customers) },
      { icon: "entries", label: "Transactions", value: String(entries) },
    ]}
  />
);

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
  const s = useCommon();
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
      // The question is at the top.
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

  const [icon, title, text] = preview
    ? ([
        "restore",
        "Saved backup",
        "Made " + dateTime(preview.savedAt),
      ] as const)
    : unconfirmed
      ? ([
          "backup",
          "Did you save the backup file?",
          "Check that it’s in a private place you can open later.",
        ] as const)
      : (["backup", "Local backup", last] as const);
  return (
    <Screen
      scrollRef={scroll}
      title={preview ? "Restore backup" : "Backup & restore"}
      onBack={back}
      disabled={busy}
      hero={
        <View accessibilityLiveRegion="polite" style={[s.inline, { gap: 12 }]}>
          <IconCircle name={icon} tone="lime" />
          <View style={s.flex}>
            <Text
              accessibilityRole="header"
              style={[s.heading, { color: c.onPrimary }]}
            >
              {title}
            </Text>
            <Text style={[s.hint, { color: c.heroText }]}>{text}</Text>
          </View>
        </View>
      }
      footer={
        preview ? (
          <Button
            grow
            label="Replace records & restore"
            tone="danger"
            onPress={() => confirm(preview)}
          />
        ) : unconfirmed ? (
          <>
            <Button
              grow
              label="Yes, I saved it"
              onPress={() => confirmSaved(unconfirmed)}
            />
            <Button
              grow
              label="No, not yet"
              tone="outlined"
              onPress={() => setUnconfirmed(undefined)}
            />
          </>
        ) : (
          <Button
            grow
            label={busy ? "Please wait…" : "Create backup"}
            disabled={busy}
            onPress={share}
          />
        )
      }
    >
      {preview ? (
        <>
          <Records
            customers={preview.customers.length}
            entries={preview.entries.length}
          />
          <Notice
            warm
            icon="restore"
            text="This will replace all current customers and transactions with the saved copy. Changes since the backup will be lost."
            style={{ marginTop: 16 }}
          />
        </>
      ) : (
        <Notice
          icon="lock"
          text="Save the JSON file somewhere private. It’s unencrypted and includes customer names, phone numbers and transaction history."
        />
      )}
      <SectionHeading title="Current records" />
      <Records {...counts} />
      {!preview && !unconfirmed && (
        <ListRow
          icon="restore"
          title="Restore backup"
          text="Preview saved records first"
          disabled={busy}
          onPress={pick}
          style={{ marginTop: 16 }}
        />
      )}
    </Screen>
  );
}
