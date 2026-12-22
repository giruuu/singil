# Singil progress

Status on December 23, 2026. AI-assisted summary.

## In main

Merged in [pull request #1](https://github.com/giruuu/singil/pull/1): browser tests, the forgotten PIN warning, safer Back and tabs, and hidden amounts that stay hidden.

## In review: new design

The first version of the design was never pushed, so it was rebuilt from these notes on the `ui-redesign` branch.

| Area | What changes |
| --- | --- |
| Home | Recent activity sits in a card. A backup reminder appears after five entries, then weekly if there are new entries. |
| Customers | Customers are grouped in one card. A search with no match offers to add that name. |
| Customer page | The balance card matches Home. **Share reminder** is a clear button. |
| Activity and history | Entries are grouped by day. |
| Backup | Singil shows the last backup date and asks whether the file was saved before counting it. |
| Forms | Customer name problems appear beside the field. Amounts like 1,250.50 are accepted. |
| Settings | Options are grouped in cards, with the last backup date. |
| Lock screen | The fingerprint label stays on one line. |
| Guided tour | Uses the new cards. |
| Everywhere | Buttons react when pressed, small ones are easier to tap, and hints and borders are easier to see. |

### Checks

| Check | Result |
| --- | --- |
| Type checks | Pass |
| Unit tests | 24 of 24 pass |
| Browser tests | 55 of 55 pass |
| Android and iOS bundles | Both export |
| Real phone | Not yet tried |

To click through the design in a browser, run `npm ci` and `npm run dev` in `e2e`.

## Next

1. Review and merge the pull request.
2. Try it on a real phone, especially the share sheet, screen reader and large text.

## To decide

Pressing Back while recording an entry discards the typed amount without asking. The new design doesn’t change this. Should Singil ask first?
