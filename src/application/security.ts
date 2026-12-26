import { cooldownFor, PIN_LENGTH, samePin } from "../domain/pin.ts";
import { cleanCode, CODE_LENGTH, makeCode } from "../domain/recovery.ts";

export interface SecurityStorage {
  available(): Promise<boolean>;
  firstLaunchOfInstall(): Promise<boolean>;
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  wipe(key: string): Promise<void>;
  /** Unpredictable bytes, fit for a secret. */
  randomBytes(count: number): Promise<ArrayLike<number>>;
}

export const KEY = {
  pin: "singil.lock.pin",
  bio: "singil.lock.biometric",
  fails: "singil.lock.fails",
  until: "singil.lock.until",
  code: "singil.lock.recovery",
  codeUnwritten: "singil.lock.recovery.unwritten",
  codeFails: "singil.lock.recovery.fails",
  codeUntil: "singil.lock.recovery.until",
  reset: "singil.lock.reset",
} as const;

export type Recovery = {
  exists: boolean;
  /** The owner confirmed the code is on paper. */
  written: boolean;
  /** When the PIN was last reset with a code, or 0. */
  resetAt: number;
  /** When a code can be tried again, or 0. */
  until: number;
};
export type CodeCheck = { ok: true } | { ok: false; wait: number };

/** Gets someone back in when they forget their PIN, with a code on paper. */
export function createRecovery(
  storage: SecurityStorage,
  clock: () => number = Date.now,
) {
  const { read, write, wipe } = storage;
  let checking = false;

  /** The old code stops working. */
  async function replaceCode() {
    const code = makeCode(await storage.randomBytes(CODE_LENGTH));
    await write(KEY.codeUnwritten, "1");
    await write(KEY.code, code);
    await Promise.all([wipe(KEY.codeFails), wipe(KEY.codeUntil)]);
    return code;
  }

  return {
    replaceCode,

    /** The owner says the code is on paper. */
    confirmWritten: () => wipe(KEY.codeUnwritten),

    async state(): Promise<Recovery> {
      const [code, unwritten, reset, until] = await Promise.all([
        read(KEY.code),
        read(KEY.codeUnwritten),
        read(KEY.reset),
        read(KEY.codeUntil),
      ]);
      return {
        exists: !!code,
        written: !!code && !unwritten,
        resetAt: Number(reset) || 0,
        until: Number(until) || 0,
      };
    },

    /**
     * Saves a PIN and returns the code that goes with it. The PIN goes first:
     * if the phone dies in between, the owner knows the PIN but not the code.
     * If the code can’t be saved, the old PIN comes back.
     */
    async savePin(pin: string, { reset = false } = {}) {
      if (!/^\d+$/.test(pin) || pin.length !== PIN_LENGTH)
        throw new Error("PIN must be 4 digits");
      const before = await read(KEY.pin);
      await Promise.all([wipe(KEY.fails), wipe(KEY.until), wipe(KEY.bio)]);
      const resetAt = reset ? clock() : 0;
      try {
        await write(KEY.pin, pin);
        const code = await replaceCode();
        await (reset ? write(KEY.reset, String(resetAt)) : wipe(KEY.reset))
          // Only a note for the owner. The new PIN already counts.
          .catch(() => {});
        return { code, resetAt };
      } catch (error) {
        await (before ? write(KEY.pin, before) : wipe(KEY.pin)).catch(() => {});
        throw error;
      }
    },

    async checkCode(typed: string): Promise<CodeCheck> {
      if (checking) return { ok: false, wait: 0 };
      checking = true;
      try {
        const now = clock();
        const until = Number(await read(KEY.codeUntil)) || 0;
        if (until > now) return { ok: false, wait: until - now };
        // Counted before comparing, so closing the app can’t skip the counter.
        const fails = (Number(await read(KEY.codeFails)) || 0) + 1;
        const wait = cooldownFor(fails);
        await Promise.all([
          write(KEY.codeFails, String(fails)),
          write(KEY.codeUntil, String(wait ? now + wait : 0)),
        ]);
        const code = await read(KEY.code);
        if (!code || !samePin(code, cleanCode(typed)))
          return { ok: false, wait };
        await Promise.all([wipe(KEY.codeFails), wipe(KEY.codeUntil)]);
        return { ok: true };
      } finally {
        checking = false;
      }
    },
  };
}
