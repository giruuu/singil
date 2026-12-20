export type Customer = {
  id: number;
  name: string;
  phone: string;
  balance: number;
};
export type Entry = {
  id: number;
  customer: number;
  name: string;
  created: number;
  note: string;
  amount: number;
  original?: number | null;
  reversal?: number | null;
};
export function daily(entries: Entry[], now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  let bayad = 0,
    utang = 0;
  for (const e of entries) {
    if (e.original || e.reversal) continue;
    if (e.created < start.getTime() || e.created >= end.getTime()) continue;
    if (e.amount < 0) bayad -= e.amount;
    else utang += e.amount;
  }
  return { bayad, utang };
}
