# Singil user and developer guide

[Back to Singil](README.md)

## Try it in two minutes

On an empty ledger, follow the introduction and choose **Take a guided tour**. You can also open **Settings → Help** to replay the introduction or start the tour directly. The tour dims the screen, lights one button at a time and explains it. Tap **Next** or the lit button to move on. It shows example data and never opens your records.

To try the regular ledger, use a fictional customer. These steps create persistent records.

1. Open **Customers → New customer**. Enter a name and optionally a phone number. Save the customer.
2. Tap **Add utang**. Enter ₱100, add an optional note such as “Rice”, then review and confirm. The customer owes ₱100.
3. Choose **Bayad** and enter ₱40. Check the customer and the new ₱60 balance before confirming. **Bayad lahat** fills in the entire outstanding balance.
4. Open **Activity** to see both records. Return to **Home** to check the total across all customers. The eye button hides amounts until you show them again, even after restarting.
5. Reopen Singil to verify that the ledger is still there.

## Everyday tasks

| Task | Where to go |
| --- | --- |
| Find a customer | **Customers** → search by name or phone digits. If no one matches, tap **Add** to create a customer with that name. |
| Update a name or number | Customer profile → **Edit**. Past entries follow the updated profile. |
| Send a balance reminder | Customer profile → **Share reminder**. Check the recipient and message in the system share sheet. |
| Fix an incorrect payment | **Activity** → transaction → **Void transaction**. Read the balance preview and supply a reason. |
| Switch to dark mode | **Settings → Appearance** → **System**, **Light** or **Dark**. System follows the phone. |
| Turn vibration or sound on or off | **Settings → Sound & vibration**. Vibration starts on and sound starts off. |
| Protect access | **Settings → Security** → set and confirm a four-digit PIN, then write down the recovery code |
| Get back in after forgetting the PIN | Lock screen → **Forgot PIN?** → enter the recovery code → choose a new PIN → write down the new code |
| Move to another device | **Settings → Backup & restore** → export the ledger, transfer it privately, then restore it on the other device |

### How corrections work

Voiding creates an equal and opposite entry. The original and reversal stay in history and are excluded from daily totals. For example, voiding the ₱40 payment above returns the balance to ₱100. Record the correct payment as a new entry. If voiding a sale would put the balance below zero, check the later payments first.

### Privacy and recovery

**Backups are unencrypted JSON files.** They contain customer details, transaction notes and correction history. Keep them in a private location. Temporary copies may remain in device caches.

- Singil keeps its ledger on the device without automatic cloud sync. Export a backup before uninstalling or switching phones.
- To export, choose **Create backup** and save the file through the share sheet. On iOS, use **Save to Files**. Check that the file exists, then tap **Yes, I saved it** so Singil can show your last backup date.
- Home reminds you to back up after five entries, then weekly when there are new entries.
- To restore, select the JSON file, compare the saved and current counts, then confirm replacement. **Restore replaces the whole ledger.** Export current records first if you may need them. Invalid imports are rejected. A failed database write rolls back the replacement.
- App lock settings stay on the device. A PIN restricts access through the app. It does not encrypt the ledger or backups.
- Each PIN comes with a recovery code, shown once. Keep it on paper, away from the phone: anyone with both can open Singil. Using it needs no internet and keeps your records. A PIN set before recovery codes existed has none until you tap **Get code** in **Settings → Security**.
- Singil never accepts the phone’s own passcode, because other people may know it. If you lose both the PIN and the code, you must reinstall Singil, which erases the ledger on the phone. Keep a backup you can access independently.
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

## Architecture

[App.tsx](App.tsx) connects the screens to the ledger service, SQLite, secure storage and backup files. The domain and application layers run without React Native or Expo.

| Directory | Responsibility |
| --- | --- |
| [Domain](src/domain/) | Money, activity totals, customer search, theme choice, PIN rules and backup validation |
| [Application](src/application/) | Customer and transaction operations, preferences, vibration and sound rules, typed errors, storage and file interfaces |
| [Infrastructure](src/infrastructure/) | SQLite schema and queries, saved preferences, the vibration motor and speaker, secure storage, backup import and export |
| [Presentation](src/presentation/) | Navigation, screens, light and dark palettes, layout sizes, practice tour and shared controls |
| [Tests](tests/) | Node tests for ledger behavior, persistence and shared styles |

Each layer imports only from itself and the layers above it in the table, except that Presentation never imports Infrastructure. A test enforces this.

Colors come from [palette.ts](src/presentation/palette.ts) through `useTheme()`, and screen size decisions from `useLayout()` in [layout.ts](src/presentation/layout.ts). Avoid fixed colors in screens so both themes stay readable. The theme choice stays on the device and is not part of a backup.

Build screens from the shared parts in [ui.tsx](src/presentation/ui.tsx), such as `ScreenHeader`, `Button`, `ListRow`, `Field` and `Notice`. Text sizes, corners and shadows come from [styles.ts](src/presentation/styles.ts) and the palette. A test rejects one-off sizes and colors in screens.

To add a tour step, mark the control with a `spot` from [spot.tsx](src/presentation/spot.tsx), then describe it in [PracticeTour.tsx](src/presentation/PracticeTour.tsx).

Vibration and sound follow a saved entry or a wrong PIN, through `useFeedback()`. Animation goes through [motion.tsx](src/presentation/motion.tsx), which stays still when the phone asks for reduced motion.

Icons live in [icons.tsx](src/presentation/icons.tsx). They share one grid, line width and soft fill, come in three sizes, and each symbol has one meaning. The logo is a sari-sari store awning over a torn receipt. [Logo.tsx](src/presentation/Logo.tsx) draws it in the app, and the icons in `assets` come from the same shapes in [logo.svg](design/logo.svg).

Money is stored in integer centavos. The allowed balance per customer runs from zero to ₱999,999,999.99. Daily totals use the device’s local calendar day. Tests cover amount parsing, balance limits, persistence, voids, backup validation, rollback and tutorial eligibility.

## Releases

GitHub Actions checks pull requests, pushes to main and version tags with Node 24, TypeScript, tests and Expo exports for Android and iOS.

For a stable release, update the versions in app.json, package.json and package-lock.json. After main passes, push an annotated tag matching the version (for example, `v1.0.1`). Use the tag message for release notes. The workflow repeats verification, builds a signed Android APK and publishes it alongside the source ZIP and SHA-256 checksums. To add a missing APK to an existing release, run **CI and release** from main with the original release tag. Existing assets are never overwritten.

Android updates require the same package (`com.giruuu.singil`), signing key and a higher version code. CI calculates the code as major × 1,000,000 + minor × 1,000 + patch. Keep a secure offline backup of the PKCS12 keystore (alias `singil`) and its password. GitHub Actions reads the base64 keystore from `ANDROID_KEYSTORE` and its password from `ANDROID_STORE_PASSWORD`. Never commit either value.

## Design preview only

Open [the simplified optional due-date prototype](design/Singil-simple.html) in a browser. It is a standalone mockup with sample records and a fixed demo date of December 20, 2026. It does not connect to the mobile ledger or send messages.

Try saving an utang with just an amount. For a dated sale, expand **Due date (optional)**. Each sale can have its own date. The prototype applies payments to the oldest sale first and marks only unpaid amounts past their due dates as overdue. **Reset demo** restores the sample records.

### Prototype screenshots

These two views show the proposed Add utang form. The date picker stays closed until you tap **Due date (optional)**.

| Default form | Optional date picker |
| --- | --- |
| <img src="docs/screenshots/optional.png" width="265" alt="Prototype amount field with optional date collapsed" /> | <img src="docs/screenshots/date.png" width="265" alt="Prototype with date field, No due date, Tomorrow and In 7 days" /> |
