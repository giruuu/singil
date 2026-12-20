export const PIN_LENGTH = 4;
export const FREE_TRIES = 5;
const BASE_COOLDOWN = 30_000;
const MAX_COOLDOWN = 15 * 60_000;

/** Cooldown after the n-th consecutive wrong PIN (0 while tries remain). */
export function cooldownFor(fails: number) {
  if (fails < FREE_TRIES) return 0;
  return Math.min(BASE_COOLDOWN * 2 ** (fails - FREE_TRIES), MAX_COOLDOWN);
}

/** Compare without exiting early on the first differing digit. */
export function samePin(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function weakPin(pin: string) {
  return (
    /^(\d)\1{3}$/.test(pin) ||
    "0123456789".includes(pin) ||
    "9876543210".includes(pin)
  );
}
