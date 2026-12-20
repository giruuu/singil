import { secureStorage } from "./src/infrastructure/secureStorage";
import { useMemo } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { schema } from "./src/infrastructure/schema";
import { sqliteStore } from "./src/infrastructure/sqlite";
import { backupFiles } from "./src/infrastructure/files";
import { createLedger } from "./src/application/ledger";
import { SecurityProvider } from "./src/presentation/Security";
import Ledger from "./src/presentation/Ledger";
function ConnectedLedger() {
  const db = useSQLiteContext();
  const ledger = useMemo(() => createLedger(sqliteStore(db)), [db]);
  return <Ledger ledger={ledger} files={backupFiles} />;
}
export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider
        databaseName="singil.db"
        onInit={(db) => db.execAsync(schema)}
      >
        <StatusBar style="dark" />
        <SecurityProvider storage={secureStorage}>
          <ConnectedLedger />
        </SecurityProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
