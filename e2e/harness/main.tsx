import { createRoot } from "react-dom/client";
import type { SQLiteDatabase } from "expo-sqlite";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SecurityProvider } from "../../src/presentation/Security";
import Ledger from "../../src/presentation/Ledger";
import { createLedger } from "../../src/application/ledger";
import { sqliteStore } from "../../src/infrastructure/sqlite";
import { createPreferences } from "../../src/application/preferences";
import { sqlitePreferences } from "../../src/infrastructure/preferences";
import { createFeedback } from "../../src/application/feedback";
import { FeedbackProvider } from "../../src/presentation/feedback";
import { ThemeProvider } from "../../src/presentation/theme";
import { openDatabase } from "./sqljsStore";
import { createWebBackupFiles, createWebSecurityStorage } from "./adapters";
import { AlertHost, pressBack, setAppState } from "./shims/react-native";
import { installApi } from "./testApi";

const db = await openDatabase();
installApi({
  execSql: db.execSync,
  querySql: db.getAllSync,
  pressBack,
  setAppState,
});
document.documentElement.dataset.ready = "true";
const ledger = createLedger(sqliteStore(db as unknown as SQLiteDatabase), () =>
  Date.now(),
);
const preferences = createPreferences(
  sqlitePreferences(db as unknown as SQLiteDatabase),
);
const { cues } = window.__singilTest;
const feedback = createFeedback(
  {
    vibration: (cue) => cues.push(`vibration:${cue}`),
    sound: (cue) => cues.push(`sound:${cue}`),
  },
  preferences,
);
createRoot(document.getElementById("root")!).render(
  <SafeAreaProvider>
    <ThemeProvider preferences={preferences}>
      <FeedbackProvider feedback={feedback}>
        <SecurityProvider storage={createWebSecurityStorage()}>
          <Ledger
            ledger={ledger}
            preferences={preferences}
            files={createWebBackupFiles()}
          />
        </SecurityProvider>
      </FeedbackProvider>
    </ThemeProvider>
    <AlertHost />
  </SafeAreaProvider>,
);
