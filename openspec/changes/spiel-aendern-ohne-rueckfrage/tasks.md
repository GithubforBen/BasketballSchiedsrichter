# Tasks

## 1. Edit a game without re-confirmation

```yaml
files: [src/server/admin/games.ts, src/app/bearbeiten/**]
depends: []
scenarios: []
agent: implementer
```

- [x] 1.1 `editGame` notifies only on a changed kickoff (to the minute) or a cancellation; saves venue, home and away silently; the form gets "Heim" and "Gast", drops "Halle geändert" and the button reads "Speichern" (hotfix PR #11, commit d096d08)
  - Done when: `npm run typecheck` exits 0

## 2. Tests

```yaml
files: [src/server/admin/admin.integration.test.ts, e2e/admin.spec.ts]
depends: [1]
scenarios: [spiel-bearbeiten#time-changed, spiel-bearbeiten#time-and-venue-changed-together, spiel-bearbeiten#seconds-do-not-count-as-a-move, spiel-bearbeiten#venue-changed, spiel-bearbeiten#teams-changed, spiel-bearbeiten#empty-team-rejected, spiel-bearbeiten#form-shows-teams]
agent: implementer
```

- [ ] 2.1 Integration tests for every `editGame` scenario, each marked with `// spec: spiel-bearbeiten#<scenario>`
  - Done when: `npx vitest run src/server/admin` passes against a test database
- [ ] 2.2 E2E: the edit form shows "Heim" and "Gast", and changing the venue saves without informing anyone
  - Done when: `npx playwright test e2e/admin.spec.ts` passes in CI

## 3. Knowledge

```yaml
files: [knowledge/**]
depends: [1]
scenarios: []
agent: knowledge-curator
```

- [ ] 3.1 Write the concepts listed in knowledge.md
  - Done when: `node scripts/specfold.mjs validate` exits 0

## Workflow follow-up

- Archive the change, then run `specfold sync <change>` and commit the result in the same PR.
