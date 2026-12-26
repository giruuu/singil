// No I, O, 0 or 1: they are easy to mix up on paper.
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 8;

/** Turns random bytes into a code. 32 letters divide 256, so none is likelier. */
export function makeCode(bytes: ArrayLike<number>) {
  if (bytes.length < CODE_LENGTH) throw new Error("Not enough random bytes");
  return Array.from(
    { length: CODE_LENGTH },
    (_, i) => LETTERS[bytes[i] % LETTERS.length],
  ).join("");
}

/** What was typed, without the case, spaces and dashes people add. */
export const cleanCode = (typed: string) =>
  typed.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** ABCD-EFGH, which is easier to copy and check. */
export const showCode = (code: string) =>
  code.slice(0, CODE_LENGTH / 2) + "-" + code.slice(CODE_LENGTH / 2);
