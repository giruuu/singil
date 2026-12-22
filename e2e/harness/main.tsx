import { createRoot } from "react-dom/client";
import type { SQLiteDatabase } from "expo-sqlite";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SecurityProvider } from "../../src/presentation/Security";
import Ledger from "../../src/presentation/Ledger";
import { createLedger } from "../../src/application/ledger";
import { sqliteStore } from "../../src/infrastructure/sqlite";
import { openDatabase } from "./sqljsStore";
import { createWebBackupFiles, createWebSecurityStorage } from "./adapters";
import { AlertHost, pressBack, setAppState } from "./shims/react-native";
import { installApi } from "./testApi";

const db = await openDatabase();
installApi({ execSql: db.execSync, querySql: db.getAllSync, pressBack, setAppState });
document.documentElement.dataset.ready = "true";
const ledger = createLedger(sqliteStore(db as unknown as SQLiteDatabase), () => Date.now());
createRoot(document.getElementById("root")!).render(
  <SafeAreaProvider>
    <SecurityProvider storage={createWebSecurityStorage()}>
      <Ledger ledger={ledger} files={createWebBackupFiles()} />
    </SecurityProvider>
    <AlertHost />
  </SafeAreaProvider>,
);
