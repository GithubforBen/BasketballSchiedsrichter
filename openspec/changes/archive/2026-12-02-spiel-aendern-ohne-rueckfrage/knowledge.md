## Delta

```yaml
ops:
  - op: create
    path: capabilities/spiel-bearbeiten.md
    type: Capability
    summary: Was eine Änderung am Spiel für die Eingetragenen bedeutet; nur ein neuer Termin fragt erneut nach, Halle und Teams werden still gespeichert.
  - op: update
    path: domain/verschiebung.md
    type: Business Rule
    summary: "Regel 17 gilt nur für Datum und Uhrzeit: eine andere Halle oder andere Teams lösen keine Nachricht und keine neue Bestätigung aus."
empty_reason: ""
```

## Notes

Shipped first as hotfix PR #11 on `main`, before `main` had OpenSpec; this change documents it on `dev`. The CSV import's duplicate detection by kickoff, home and away is unchanged (see brief, out of scope).
