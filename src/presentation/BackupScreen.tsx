import { type, useCommon } from "./styles";
import { dateTime } from "./dates";
import { useRef, useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import type { BackupData, BackupRecord } from "../domain/backup";
import type { BackupFiles, LedgerService } from "../application/ledger";
import {
  Button,
  Icon,
  ListRow,
  Notice,
  ScreenHeader,
  SectionHeading,
  TextButton,
} from "./ui";
import type { IconName } from "./icons";
import { useBackHandler } from "./Security";
type Counts = { customers: number; entries: number };
function CountsPanel({ customers, entries }: Counts) {
  const s = useCommon();
  const count = (icon: IconName, label: string, value: number) => (
    <View style={s.column}>
      <View style={[s.inline, { flexWrap: "wrap" }]}>
        <Icon name={icon} size="sm" />
        <Text style={s.hint}>{label}</Text>
      </View>
      <Text style={[s.amount, { fontSize: type.title }]}>{value}</Text>
    </View>
  );
  return (
    <View style={[s.panel, { flexDirection: "row", gap: 12 }]}>
      {count("users", "Customers", customers)}
      {count("entries", "Transactions", entries)}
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
  const s = useCommon();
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
    <ScrollView ref={scroll} contentContainerStyle={s.body}>
      <ScreenHeader
        title={preview ? "Restore backup" : "Backup & restore"}
        onBack={back}
        disabled={busy}
      />
      {preview ? (
        <>
          <SectionHeading title="Saved backup" style={{ marginTop: 0 }} />
          <CountsPanel
            customers={preview.customers.length}
            entries={preview.entries.length}
          />
          <Text style={[s.hint, { marginTop: 8 }]}>
            Made {dateTime(preview.savedAt)}
          </Text>
        </>
      ) : unconfirmed ? (
        <Notice
          icon="backup"
          title="Did you save the backup file?"
          text="Check that it’s in a private place you can open later."
        >
          <Button
            label="Yes, I saved it"
            onPress={() => confirmSaved(unconfirmed)}
          />
          <Button
            label="No, not yet"
            tone="outlined"
            onPress={() => setUnconfirmed(undefined)}
          />
        </Notice>
      ) : (
        <>
          <ListRow icon="backup" title="Local backup" text={last} />
          <Notice
            icon="lock"
            text="Save the JSON file somewhere private. It’s unencrypted and includes customer names, phone numbers and transaction history."
            style={{ marginTop: 12 }}
          />
        </>
      )}
      <SectionHeading title="Current records" />
      <CountsPanel {...counts} />
      <View style={{ gap: 12, marginTop: 16 }}>
        {preview ? (
          <>
            <Notice
              warm
              icon="restore"
              text="This will replace all current customers and transactions with the saved copy. Changes since the backup will be lost."
            />
            <Button
              label="Replace records & restore"
              tone="danger"
              onPress={() => confirm(preview)}
            />
            <TextButton label="Cancel" onPress={cancel} />
          </>
        ) : (
          <>
            <Button
              label={busy ? "Please wait…" : "Create backup"}
              disabled={busy}
              onPress={share}
            />
            <ListRow
              icon="restore"
              title="Restore backup"
              text="Preview saved records first"
              disabled={busy}
              onPress={pick}
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}
