export const schema = `
PRAGMA recursive_triggers = ON;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT COLLATE NOCASE NOT NULL CHECK(length(trim(name))>0), phone TEXT NOT NULL, UNIQUE(name, phone));
CREATE TABLE IF NOT EXISTS local_preferences(key TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS last_backup(id INTEGER PRIMARY KEY CHECK(id=1), saved INTEGER NOT NULL, entries INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, customer INTEGER NOT NULL REFERENCES customers(id), amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount != 0), note TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reversals(original INTEGER PRIMARY KEY REFERENCES entries(id), reversal INTEGER NOT NULL UNIQUE REFERENCES entries(id));
CREATE TRIGGER IF NOT EXISTS validate_reversal BEFORE INSERT ON reversals
WHEN NOT EXISTS(
 SELECT 1 FROM entries a JOIN entries b ON b.customer=a.customer
 WHERE a.id=NEW.original AND b.id=NEW.reversal AND b.id>a.id
 AND a.amount=-b.amount AND length(trim(b.note))>0
) OR EXISTS(SELECT 1 FROM reversals WHERE reversal=NEW.original OR original=NEW.reversal)
BEGIN SELECT RAISE(ABORT,'Invalid reversal'); END;
CREATE INDEX IF NOT EXISTS by_customer ON entries(customer);
CREATE VIEW IF NOT EXISTS balances AS SELECT c.*, coalesce(sum(e.amount),0) balance FROM customers c LEFT JOIN entries e ON c.id=e.customer GROUP BY c.id;
CREATE TRIGGER IF NOT EXISTS immutable_update BEFORE UPDATE ON entries BEGIN SELECT RAISE(ABORT,'Immutable entry'); END;
CREATE TRIGGER IF NOT EXISTS immutable_delete BEFORE DELETE ON entries BEGIN SELECT RAISE(ABORT,'Immutable entry'); END;
CREATE TRIGGER IF NOT EXISTS check_balance BEFORE INSERT ON entries
WHEN NOT EXISTS(SELECT 1 FROM customers WHERE id=NEW.customer) OR (SELECT balance FROM balances WHERE id=NEW.customer)+NEW.amount NOT BETWEEN 0 AND 99999999999
BEGIN SELECT RAISE(ABORT,'Invalid balance'); END;
`;
const activityRows = `
 SELECT e.*, c.name, a.reversal, b.original FROM entries e
 JOIN customers c ON e.customer=c.id
 LEFT JOIN reversals a ON a.original=e.id
 LEFT JOIN reversals b ON b.reversal=e.id`;
export const activityQuery = activityRows + " ORDER BY e.id DESC";
export const customerQuery = activityRows + " WHERE e.customer=? ORDER BY e.id DESC";
// The dashboard needs today's totals and the three latest postings, even on quiet days.
export const homeQuery = activityRows + `
 WHERE e.created >= ? OR e.id IN (SELECT id FROM entries ORDER BY id DESC LIMIT 3)
 ORDER BY e.id DESC`;

// Keep onboarding local to this installation, independent of imported ledger files.
export const needsTutorial =
  "SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM customers) AND NOT EXISTS (SELECT 1 FROM local_preferences WHERE key='tutorial_done')";
export const finishTutorial =
  "INSERT OR IGNORE INTO local_preferences(key) VALUES('tutorial_done')";
export const lastBackup = "SELECT saved,entries FROM last_backup WHERE id=1";
export const recordBackup =
  "INSERT OR REPLACE INTO last_backup(id,saved,entries) VALUES(1,?,?)";
// No row means the theme follows the device.
export const savedTheme =
  "SELECT key FROM local_preferences WHERE key IN('theme_light','theme_dark')";
export const clearTheme =
  "DELETE FROM local_preferences WHERE key IN('theme_light','theme_dark')";
export const saveTheme = "INSERT INTO local_preferences(key) VALUES(?)";
export const amountsHidden =
  "SELECT 1 FROM local_preferences WHERE key='amounts_hidden'";
export const hideAmounts =
  "INSERT OR IGNORE INTO local_preferences(key) VALUES('amounts_hidden')";
export const showAmounts =
  "DELETE FROM local_preferences WHERE key='amounts_hidden'";
