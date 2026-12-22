import { peso } from "../domain/money.ts";

export const plural = (count: number, one: string, many = one + "s") =>
  `${count} ${count === 1 ? one : many}`;

/** An entry’s effect on the balance, always with its sign. */
export const signed = (amount: number, masked = false) =>
  (amount < 0 ? "−" : "+") + (masked ? "••••" : peso(Math.abs(amount)));

/** The last four digits, which are also what search accepts. */
export function maskedPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 4 ? "•••• " + digits.slice(-4) : "";
}
