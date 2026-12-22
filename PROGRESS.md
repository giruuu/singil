# Singil progress

Status on December 22, 2026. AI-assisted summary.

## In main

Merged in [pull request #1](https://github.com/giruuu/singil/pull/1):

- 47 browser tests that use the real app screens.
- A warning that Singil can’t recover a forgotten PIN, shown during PIN setup and on the lock screen.
- The phone’s Back button does nothing while Singil is locked.
- Tabs are hidden while recording an entry, so a stray tap can’t lose it.
- Hidden amounts stay hidden after restarting.

## In progress: new design

The design is applied in a local working copy on the `ui-polish` branch. **It isn’t committed or merged yet**, so building from main still gives the old look.

| Area | What changes |
| --- | --- |
| Home | Recent activity sits in a card. A backup reminder appears after five entries, then weekly if there is something new. |
| Customers | Customers are grouped in one card. A search with no match offers to add that name. |
| Customer page | The balance card matches Home. **Share reminder** is a clear button. |
| Activity and history | Entries are grouped by day. |
| Backup | Singil shows the last backup date and asks whether the file was saved before counting it. |
| Forms | Customer name problems appear beside the field. Amounts like 1,250.50 are accepted. |
| Settings | Options are grouped in cards, with the last backup date. |
| Everywhere | Buttons react when pressed, small ones are easier to tap, and hints and borders are easier to see. |

### Latest fixes

Trying the design as a clickable prototype showed four more problems. The fixes are written, but their browser tests haven’t finished:

- On a small phone, the question about saving the backup file was partly off the screen, with its buttons hidden.
- The fingerprint label on the lock screen split across two lines.
- The guided tour still had the old look.
- The search hint in the tour was on the wrong side.

### Checks

| Check | Result |
| --- | --- |
| Type checks | Pass with the latest fixes |
| Unit tests | 24 of 24 pass with the latest fixes |
| Browser tests | 61 of 61 passed, twice, before the latest fixes. There are now 64, and the full set hasn’t run since. |
| Android and iOS bundles | Not yet exported with the new design |
| Real phone | Not yet tried |

## Next

1. Run all 64 browser tests and export the Android and iOS bundles.
2. Rebuild the clickable prototype with the latest fixes and review it.
3. Commit the design and open a pull request.
4. Try it on a real phone.
5. Replace the README picture, which will still show the old look.

## To decide

Pressing Back while recording an entry discards the typed amount without asking. This is how main works today, and the new design doesn’t change it. Should Singil ask first?
