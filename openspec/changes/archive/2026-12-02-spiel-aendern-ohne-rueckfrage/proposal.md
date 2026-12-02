# Proposal

## Why

Admins correct the venue or the team names of a game regularly (a different hall, a typo, a renamed team). Until now any venue change counted as a relocation: the game switched to "moved", the relocation counter increased and every referee and substitute got a message asking them to confirm again or decline. That costs WhatsApp messages and the referees' patience for a change that does not affect whether they can make it. Team names could not be edited in the form at all.

## What Changes

- Only a changed date or time (and a cancellation) sends the relocation message with decline option and asks for re-confirmation (rule 17).
- Venue, home and away are saved without a message, without a state change and without a new confirmation round.
- The game edit form gets "Heim" and "Gast" fields; the reason "Halle geändert" is removed and the button reads "Speichern".
- The kickoff is compared to the minute, so stored seconds no longer trigger a move.

## Capabilities

### New Capabilities

- `spiel-bearbeiten`: how an admin edit of a game affects the assigned referees and substitutes.

### Modified Capabilities

## Impact

- Code: `src/server/admin/games.ts` (`editGame`), `src/app/bearbeiten/page.tsx`, `src/app/bearbeiten/actions.ts`, integration tests in `src/server/admin/admin.integration.test.ts`.
- No database migration.
- Shipped first as hotfix PR #11 on `main`.
