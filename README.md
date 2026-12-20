# Singil

Singil is an offline credit ledger for small shops. Record an **utang** when a customer buys on credit and a **bayad** when they pay. The customer’s remaining balance updates after every confirmed entry. Amounts are in Philippine pesos.

## Screenshots

<img src="docs/screenshots/home.png" width="275" alt="Singil dashboard with ₱100 utang, ₱50 bayad and ₱50 left to collect" />

Captured in Expo Go on an iPhone 17 simulator running iOS 26.5. The blue gear belongs to Expo Go. The example uses fictional records. The dashboard shows one ₱100 sale less a ₱50 payment.

## Try it in two minutes

On an empty ledger, follow the introduction and choose **Take a guided tour**. You can also open **Settings → Help** to replay the introduction or start the tour directly. Practice data disappears when you leave the tour.

To try the regular ledger, use a fictional customer. These steps create persistent records.

1. Open **Customers → New customer**. Enter a name and optionally a phone number. Save the customer.
2. Tap **Add utang**. Enter ₱100, add an optional note such as “Rice”, then review and confirm. The customer owes ₱100.
3. Choose **Bayad** and enter ₱40. Check the customer and the new ₱60 balance before confirming. **Bayad lahat** fills in the entire outstanding balance.
4. Open **Activity** to see both records. Return to **Home** to check the total across all customers. The eye button hides amounts on the dashboard.
5. Reopen Singil to verify that the ledger is still there.

## Everyday tasks

| Task | Where to go |
| --- | --- |
| Find a customer | **Customers** → search by name or phone digits |
| Update a name or number | Customer profile → **Edit**. Past entries follow the updated profile. |
| Send a balance reminder | Customer profile → **Share reminder**. Check the recipient and message in the system share sheet. |
| Fix an incorrect payment | **Activity** → transaction → **Void transaction**. Read the balance preview and supply a reason. |
| Protect access | **Settings → Security** → set and confirm a four-digit PIN |
| Move to another device | **Settings → Backup & restore** → export the ledger, transfer it privately, then restore it on the other device |

### How corrections work

Voiding creates an equal and opposite entry. The original and reversal stay in history and are excluded from daily totals. For example, voiding the ₱40 payment above returns the balance to ₱100. Record the correct payment as a new entry. If voiding a sale would put the balance below zero, check the later payments first.

### Privacy and recovery

**Backups are unencrypted JSON files.** They contain customer details, transaction notes and correction history. Keep them in a private location. Temporary copies may remain in device caches.

- Singil keeps its ledger on the device without automatic cloud sync. Export a backup before uninstalling or switching phones.
- To export, choose **Create backup** and save the file through the share sheet. On iOS, use **Save to Files**. Check the file exists before relying on it.
- To restore, select the JSON file, compare the saved and current counts, then confirm replacement. **Restore replaces the whole ledger.** Export current records first if you may need them. Invalid imports are rejected. A failed database write rolls back the replacement.
- App lock settings stay on the device. A PIN restricts access through the app. It does not encrypt the ledger or backups. There is no PIN recovery service. Keep a backup you can access independently.
- Biometric unlock is optional on supported devices. Face ID needs a native build with its permission configured. Use a PIN when testing through Expo Go.

## Run locally

The project uses Expo SDK 58, React Native 0.88, React 19, TypeScript and SQLite. Use Node.js 24.3 or later in the 24.x series and npm. With nvm installed, run these commands from the repository root.

```sh
nvm install
nvm use
npm ci
npm start
```

Open the QR code in a compatible Expo Go installation, or select a configured simulator from the Expo terminal. The development server must stay running while using Expo Go. The ledger itself works offline.

| Command | Purpose |
| --- | --- |
| `npm run ios` | Launch with Expo on a Mac with Xcode and an installed iOS simulator runtime |
| `npm run android` | Launch with Expo on a configured Android emulator |
| `npm run typecheck` | Check TypeScript across the project |
| `npm test` | Run the Node SQLite test suite |
| `npx expo export --platform ios --platform android` | Verify production JavaScript bundling for both platforms |

If iOS asks to open Expo Go, tap **Open**. If Metro’s default port is busy, run `npm start -- --port 8098` and open the new project URL. For a missing backup in Files, use **Browse** and navigate to the original save location.

## Project guide

| Files | Responsibility |
| --- | --- |
| [App.tsx](App.tsx), [Dashboard.tsx](Dashboard.tsx), [ui.tsx](ui.tsx) | Navigation, customer workflows, dashboard and shared icons |
| [Tutorial.tsx](Tutorial.tsx), [TourBanner.tsx](TourBanner.tsx) | Introduction and guided practice prompts. The practice ledger runs in App.tsx. |
| [EntryFlow.tsx](EntryFlow.tsx), [Transaction.tsx](Transaction.tsx) | Amount entry, review, confirmation and corrections |
| [ledger.ts](ledger.ts), [activity.ts](activity.ts) | Database schema, balance rules, peso formatting and daily totals |
| [backup.ts](backup.ts), [BackupScreen.tsx](BackupScreen.tsx) | Backup format, validation, export and transactional restore |
| [Security.tsx](Security.tsx) | PIN setup, automatic locking and biometric unlock |

Money is stored in integer centavos. The allowed balance per customer runs from zero to ₱999,999,999.99. Daily totals use the device’s local calendar day. Tests cover amount parsing, balance limits, persistence, voids, backup validation, rollback and tutorial eligibility.

## Design preview only

Open [the simplified optional due-date prototype](design/Singil-simple.html) in a browser. It is a standalone mockup with sample records and a fixed demo date of December 20, 2026. It does not connect to the mobile ledger or send messages.

Try saving an utang with just an amount. For a dated sale, expand **Due date (optional)**. Each sale can have its own date. The prototype applies payments to the oldest sale first and marks only unpaid amounts past their due dates as overdue. **Reset demo** restores the sample records.

### Prototype screenshots

These two views show the proposed Add utang form. The date picker stays closed until you tap **Due date (optional)**.

| Default form | Optional date picker |
| --- | --- |
| <img src="docs/screenshots/optional.png" width="265" alt="Prototype amount field with optional date collapsed" /> | <img src="docs/screenshots/date.png" width="265" alt="Prototype with date field, No due date, Tomorrow and In 7 days" /> |
