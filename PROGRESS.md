# Singil progress

Status on December 23, 2026. AI-assisted summary.

## In main

Merged in [pull request #1](https://github.com/giruuu/singil/pull/1): browser tests, the forgotten PIN warning, safer Back and tabs, and hidden amounts that stay hidden.

## New design

Merged in [pull request #2](https://github.com/giruuu/singil/pull/2). The warning before Back discards an entry was merged in [pull request #3](https://github.com/giruuu/singil/pull/3).

| Area | What changes |
| --- | --- |
| Home | Recent activity sits in a card. A backup reminder appears after five entries, then weekly if there are new entries. |
| Customers | Customers are grouped in one card. A search with no match offers to add that name. |
| Customer page | The balance card matches Home. **Share reminder** is a clear button. |
| Activity and history | Entries are grouped by day. |
| Backup | Singil shows the last backup date and asks whether the file was saved before counting it. |
| Forms | Customer name problems appear beside the field. Amounts like 1,250.50 are accepted. |
| Recording an entry | Back asks before discarding a typed amount or note. |
| Settings | Options are grouped in cards, with the last backup date. |
| Lock screen | The fingerprint label stays on one line. |
| Guided tour | Uses the new cards. |
| Everywhere | Buttons react when pressed, small ones are easier to tap, and hints and borders are easier to see. |

## Dark mode, screen sizes and structure

In review on the `dark-mode` branch.

| Area | What changes |
| --- | --- |
| Dark mode | **Settings → Appearance** offers System, Light and Dark. The choice is remembered. |
| Landscape and tablets | Tabs move to the side. Home, customer pages and Settings use two columns when there is room. |
| Rotation | Turning the phone keeps a half-typed entry or void reason. |
| Icons | A new matching set, with one meaning per symbol. The home screen icon replaces the Expo placeholder. |
| Structure | Preferences are separate from the ledger. Storage errors are translated before they reach a screen. Large screens are split into smaller files. |

### Checks

| Check | Result |
| --- | --- |
| Type checks | Pass |
| Unit tests | 30 of 30 pass |
| Browser tests | 65 of 65 pass |
| Android and iOS bundles | Both export |
| Real phone | Not yet tried |

To click through the design in a browser, run `npm ci` and `npm run dev` in `e2e`.

## Next

1. Review and merge dark mode.
2. Make a new native build. Rotation, automatic dark mode and the home screen icon change native settings.
3. Try it on a real phone, especially rotation, dark mode, the share sheet, screen reader and large text.
4. Move the fingerprint and face unlock call out of the Security screen, the one device service a screen still calls directly.
