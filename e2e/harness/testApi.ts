import type { BackupData } from "../../src/domain/backup";

export type SecurityMode = "normal" | "unavailable" | "error" | "write_error" | "first_launch";
export type State = "active" | "inactive" | "background";
export interface Biometry {
  available: boolean;
  types: number[];
  nextScanResult: boolean;
}
export interface TestApi {
  execSql(sql: string): void;
  querySql(sql: string): Record<string, unknown>[];
  sharedMessages: string[];
  shareShouldFail: boolean;
  backupShareShouldFail: boolean;
  lastExportedBackup?: BackupData;
  announcements: string[];
  /** Vibrations and sounds the device was asked for, in order. */
  cues: string[];
  biometry: Biometry & { prompts: string[] };
  setAppState(state: State): void;
  pressBack(): boolean;
  setSecurityMode(mode: SecurityMode): void;
  setBiometry(config: Partial<Biometry>): void;
  resetAll(): void;
}
declare global {
  interface Window { __singilTest: TestApi }
}

export const modeKey = "singil_e2e_sec_mode";
const bioKey = "singil_e2e_bio";
export function installApi(controls: Pick<TestApi, "execSql" | "querySql" | "pressBack" | "setAppState">) {
  const biometry = {
    available: false, types: [1], nextScanResult: true,
    ...JSON.parse(localStorage.getItem(bioKey) ?? "{}"),
    prompts: [] as string[],
  };
  window.__singilTest = {
    ...controls, sharedMessages: [], shareShouldFail: false, backupShareShouldFail: false, announcements: [], cues: [], biometry,
    setSecurityMode(mode) { localStorage.setItem(modeKey, mode); },
    setBiometry(config) {
      Object.assign(biometry, config);
      const { available, types, nextScanResult } = biometry;
      localStorage.setItem(bioKey, JSON.stringify({ available, types, nextScanResult }));
    },
    resetAll() {
      for (const key of Object.keys(localStorage))
        if (key.startsWith("singil_e2e_")) localStorage.removeItem(key);
      location.reload();
    },
  };
}
