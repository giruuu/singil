# Singil progress

Status on December 27, 2026. AI-assisted summary.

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

Merged in [pull request #4](https://github.com/giruuu/singil/pull/4). Part of version 1.1.0.

| Area | What changes |
| --- | --- |
| Dark mode | **Settings → Appearance** offers System, Light and Dark. The choice is remembered. |
| Landscape and tablets | Tabs move to the side. Home, customer pages and Settings use two columns when there is room. |
| Rotation | Turning the phone keeps a half-typed entry or void reason. |
| Icons | A new matching set, with one meaning per symbol. The home screen icon replaces the Expo placeholder. |
| Structure | Preferences are separate from the ledger. Storage errors are translated before they reach a screen. Large screens are split into smaller files. |

## Vibration, sound and motion

Merged in [pull request #5](https://github.com/giruuu/singil/pull/5). Part of version 1.1.0.

| Area | What changes |
| --- | --- |
| Vibration | A short buzz when an entry is saved, and a different one for a wrong PIN. On by default. |
| Sound | Two short tones for the same moments. Off by default, and quiet when an iPhone is in silent mode. |
| Settings | **Sound & vibration** has a switch for each. |
| Motion | Screens fade in and the check mark pops in after saving. Both stay still with reduced motion. |

## Depth, consistency and the guided tour

Merged in [pull request #8](https://github.com/giruuu/singil/pull/8), with the logo in [pull request #11](https://github.com/giruuu/singil/pull/11). Part of version 1.2.0.

| Area | What changes |
| --- | --- |
| Layout | Every screen has a green area with its title and main number, and a rounded sheet with the rest. One component, `Screen.tsx`, places all of it. |
| Buttons | The button that finishes a form is always in the bottom bar, where the tabs would be. **Add utang** and **Bayad** sit in the green area. |
| Double taps | The second half of a double tap no longer presses the next screen’s button, so **Review** can’t also confirm. |
| Keyboard | The bottom bar is meant to stay above the keyboard on Android as well. Check this on a real phone. |
| Logo | A sari-sari store awning over a torn receipt. It replaces the receipt on the app icon, Home, the introduction and the lock screen. |
| Depth | Cards, buttons and tabs have soft shadows, in both themes. |
| Color | Each customer’s initials have their own color. |
| Motion | Content rises into place, the open tab’s pill widens, and the new balance counts up after saving. All stay still with reduced motion. |
| Headers | The title is always in the same place, with Back on its left and any action on its right. |
| Customers and entries | A customer or an entry looks the same on every screen. Only their own page shows the full phone number. |
| Buttons, fields, notices and empty lists | One style of each across the app. |
| Amounts and dates | Same signs and date style everywhere. The year shows only when it isn’t this year, or on the transaction itself. |
| Guided tour | Dims the screen, lights one real button at a time and explains it, in 8 steps instead of 14, with no typing. |

### Checks

| Check | Result |
| --- | --- |
| Type checks | Pass |
| Unit tests | 43 of 43 pass |
| Browser tests | 84 of 84 pass |
| Android and iOS bundles | Both export |
| Real phone | Not yet tried |

To click through the design in a browser, run `npm ci` and `npm run dev` in `e2e`.

## Forgotten PIN

Merged in [pull request #10](https://github.com/giruuu/singil/pull/10). Part of version 1.2.0.

| Area | What changes |
| --- | --- |
| Setting a PIN | Singil shows an 8-character recovery code once, to keep on paper. |
| Lock screen | **Forgot PIN?** takes the code, then a new PIN, then shows a new code. The old code stops working and the records stay. |
| Wrong codes | Five tries, then waits that grow from 30 seconds to 15 minutes. Restarting the app doesn’t reset them, and a blocked PIN pad doesn’t block the code. |
| Leaving halfway | The reset starts again from the PIN pad. A code nobody confirmed writing down is marked in Settings. |
| Older PINs | Settings says **No recovery code** until the owner gets one. |
| Phone passcode | Never opens Singil, because other people may know it. |

## Next

1. Try the new shadows, guided tour and recovery code on a real phone, and check that the keyboard doesn’t cover the bottom button.
2. Also try vibration, sound, rotation, dark mode, the share sheet, screen reader and large text there.
3. Check that the logo doesn’t look like an existing trademark.
4. Replace the README pictures, which show the older design.
5. Move the fingerprint and face unlock call out of the Security screen, the one device service a screen still calls directly.
