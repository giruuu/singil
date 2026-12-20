import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import { Platform } from "react-native";
import { validateBackup, type BackupData } from "../domain/backup";
import type { BackupFiles } from "../application/ledger";
export const backupFiles: BackupFiles = {
  async share(data: BackupData) {
    let file: File | undefined;

    try {
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("Sharing unavailable");
      }

      file = new File(Paths.cache, "Singil-" + data.savedAt + ".json");
      file.create();
      file.write(JSON.stringify(data));
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        UTI: "public.json",
        dialogTitle: "Save Singil backup",
      });
    } finally {
      // Android recipients may still be reading the shared URI at this point.
      if (Platform.OS === "ios") {
        try {
          if (file?.exists) file.delete();
        } catch {
          /* temporary cache */
        }
      }
    }
  },
  async pick() {
    const result = await Picker.getDocumentAsync({
      copyToCacheDirectory: true,
      type: ["application/json", "text/plain"],
    });
    if (result.canceled) return;
    const file = new File(result.assets[0].uri);
    try {
      return validateBackup(JSON.parse(await file.text()));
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
  },
};
