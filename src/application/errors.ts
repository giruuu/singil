/** The same name and phone number already belong to a customer. */
export class DuplicateCustomerError extends Error {}

/** The request breaks a ledger rule. Retrying without changes can’t succeed. */
export class LedgerRuleError extends Error {}
