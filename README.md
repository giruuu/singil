<h1 align="center">Singil</h1>

<p align="center">
  An offline <strong>utang</strong> and <strong>bayad</strong> ledger for Filipino shop owners.
</p>

<p align="center">
  <a href="src/">Source code</a> ·
  <a href="GUIDE.md">User guide</a> ·
  <a href="GUIDE.md#run-locally">Developer setup</a> ·
  <a href="https://github.com/giruuu/singil/issues">Report an issue</a>
</p>

<p align="center">
  <a href="docs/screenshots/overview.png">
    <img src="docs/screenshots/overview.png" width="960" alt="Singil dashboard and recent activity card. A ₱100 credit sale and a ₱50 payment leave ₱50 to collect.">
  </a>
</p>

## At the counter

Record a credit sale, accept a partial payment, and see what each customer still owes. Singil works offline on iOS and Android, with no account required.

- **Utang** — Add a sale to a customer’s balance with an optional note.
- **Bayad** — Record any partial payment or tap **Bayad lahat** to settle the balance.
- **Activity** — Review transactions and correct mistakes without losing the original record.
- **Reminders** — Share a customer’s outstanding balance through your preferred messaging app.

New to Singil? Open **Settings → Help → Take a guided tour** to see what each button does without changing your records.

## Privacy and backups

Your ledger stays on your device. Protect access with a PIN or biometrics on supported devices.

Singil doesn’t sync to the cloud. Before switching phones or uninstalling the app, export a copy from **Settings → Backup & restore**. Keep the file private because it contains unencrypted customer details and transaction history.

<details>
<summary><strong>Run locally</strong></summary>

Use Node.js 24.3 or later in the 24.x series and npm.

```sh
git clone https://github.com/giruuu/singil.git
cd singil
npm ci
npm start
```

Open the project in a compatible version of Expo Go or use an iOS simulator or Android emulator. Face ID requires a native build.

See the [developer guide](GUIDE.md#run-locally) for platform setup, tests, and project structure.

</details>
