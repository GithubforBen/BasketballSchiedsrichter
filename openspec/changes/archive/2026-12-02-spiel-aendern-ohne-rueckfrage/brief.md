## Wish

"Dass quasi nichts passiert, wenn bei einem Spiel der Heim oder Gast oder die Halle angepasst wird. Also nichts außer dass es in der Datenbank geändert und überall anders angezeigt wird." Keine Benachrichtigung bei einer anderen Halle, und vor allem nicht der Mechanismus, dass die Schiris wieder bestätigen müssen. Dasselbe für eine Änderung der Teams.

## Decisions

| # | Question | Answer | Source |
| --- | --- | --- | --- |
| Q1 | What triggers the relocation message with decline option and re-confirmation? | Only a change of date or time (and a cancellation). Venue, home and away are saved silently. | user |
| Q2 | Can admins edit home and away in the game form? | Yes, the edit form gets "Heim" and "Gast" fields; until now teams were only editable in the database. | user |
| Q3 | What happens to the reason option "Halle geändert"? | Removed, it has no effect any more; the submit button is labelled "Speichern". | delegated |
| Q4 | How precisely is the kickoff compared? | To the minute; seconds stored in the column no longer count as a move. | delegated |
| Q5 | Where does the fix ship first? | As hotfix PR #11 on `main` (no OpenSpec there yet), then merged into `dev`; this change documents it on `dev`. | user |

## Out of scope

- The CSV import's duplicate detection (kickoff, home, away): renaming teams and re-importing the old CSV creates a second game.
- Notifying referees about a venue change in any other way (no info-only message).

## Open questions

## Confirmation

confirmed_by: human:GithubforBen
confirmed_at: 2026-12-02T19:20:00+01:00
