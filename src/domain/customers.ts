import type { Customer } from "./activity";

/** Matches a name or phone digits, optionally only customers who still owe. */
export function searchCustomers(
  customers: Customer[],
  query: string,
  owingOnly = false,
) {
  const text = query.trim().toLowerCase();
  return customers.filter(
    (c) =>
      (!owingOnly || c.balance > 0) &&
      (c.name + " " + c.phone).toLowerCase().includes(text),
  );
}

export function outstanding(customers: Customer[]) {
  const owing = customers.filter((c) => c.balance > 0);
  return {
    total: owing.reduce((sum, c) => sum + c.balance, 0),
    count: owing.length,
  };
}
