import { backupDue, type BackupRecord } from "../domain/backup";
import { shortDate } from "./dates";

export const lastBackupText = (last: BackupRecord | undefined, now: Date) =>
  last ? "Last backup · " + shortDate(last.saved, now) : "No backup yet";

/** The Home reminder, or nothing while no backup is due. */
export function backupReminder(
  entries: number,
  last: BackupRecord | undefined,
  now: Date,
) {
  if (!backupDue(entries, last, now.getTime())) return;
  if (!last)
    return {
      title: "Back up your records",
      text: "They’re only on this phone. Save a copy in case it’s lost.",
    };
  const added = entries - last.entries;
  return {
    title: "Time for a new backup",
    text: `${added} new ${added === 1 ? "entry" : "entries"} since ${shortDate(last.saved, now)}.`,
  };
}
