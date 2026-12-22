/** The highest balance one customer can have, in centavos. */
export const MAX_BALANCE = 99999999999;
export function cents(raw: string) {
  let s = raw.trim();
  // Commas count only as thousands separators, so "1,2" stays invalid.
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replaceAll(",", "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return 0;
  const [whole, fraction = ""] = s.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function peso(n: number) {
  if (!Number.isSafeInteger(n))
    throw new RangeError("Expected integer centavos");
  const sign = n < 0 ? "-" : "";
  n = Math.abs(n);
  return (
    sign +
    "₱" +
    Math.floor(n / 100).toLocaleString("en-US") +
    "." +
    String(n % 100).padStart(2, "0")
  );
}
