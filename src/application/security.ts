export interface SecurityStorage {
  available(): Promise<boolean>;
  firstLaunchOfInstall(): Promise<boolean>;
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  wipe(key: string): Promise<void>;
}

export const KEY = {
  pin: "singil.lock.pin",
  bio: "singil.lock.biometric",
  fails: "singil.lock.fails",
  until: "singil.lock.until",
} as const;
