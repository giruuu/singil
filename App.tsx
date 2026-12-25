import { useEffect, useMemo } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { createFeedback } from "./src/application/feedback";
import { createLedger } from "./src/application/ledger";
import { createPreferences } from "./src/application/preferences";
import { deviceFeedback } from "./src/infrastructure/feedback";
import { backupFiles } from "./src/infrastructure/files";
import { sqlitePreferences } from "./src/infrastructure/preferences";
import { schema } from "./src/infrastructure/schema";
import { secureStorage } from "./src/infrastructure/secureStorage";
import { sqliteStore } from "./src/infrastructure/sqlite";
import { FeedbackProvider } from "./src/presentation/feedback";
import Ledger from "./src/presentation/Ledger";
import { SecurityProvider } from "./src/presentation/Security";
import { ThemeProvider, useTheme } from "./src/presentation/theme";

/** Matches the status bar and window background to the screens. */
function SystemBars() {
  const { colors } = useTheme();
  useEffect(() => {
    // Only cosmetic: shows briefly behind the app while it turns or resizes.
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);
  // Every screen is deep green at the top.
  return <StatusBar style="light" />;
}
function ConnectedLedger() {
  const db = useSQLiteContext();
  const ledger = useMemo(() => createLedger(sqliteStore(db)), [db]);
  const preferences = useMemo(
    () => createPreferences(sqlitePreferences(db)),
    [db],
  );
  const feedback = useMemo(
    () => createFeedback(deviceFeedback, preferences),
    [preferences],
  );
  return (
    <ThemeProvider preferences={preferences}>
      <SystemBars />
      <FeedbackProvider feedback={feedback}>
        <SecurityProvider storage={secureStorage}>
          <Ledger
            ledger={ledger}
            preferences={preferences}
            files={backupFiles}
          />
        </SecurityProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider
        databaseName="singil.db"
        onInit={(db) => db.execAsync(schema)}
      >
        <ConnectedLedger />
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
