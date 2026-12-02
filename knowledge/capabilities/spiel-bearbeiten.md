---
type: Capability
title: Spiel bearbeiten
description: "Was eine Änderung am Spiel für die Eingetragenen bedeutet: nur ein neuer Termin fragt erneut nach, Halle und Teams werden still gespeichert."
status: draft
spec: openspec/specs/spiel-bearbeiten/spec.md
resource: ../../openspec/specs/spiel-bearbeiten/spec.md
change: 2026-12-02-spiel-aendern-ohne-rueckfrage
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-02T19:30:00+01:00 }
sources:
  - id: games
    resource: ../../src/server/admin/games.ts
  - id: bearbeiten
    resource: ../../src/app/bearbeiten/page.tsx
  - id: proposal-2026-12-02-spiel-aendern-ohne-rueckfrage
    resource: ../../openspec/changes/archive/2026-12-02-spiel-aendern-ohne-rueckfrage/proposal.md
---

# Why

Admins korrigieren regelmäßig Halle oder Teamnamen (andere Halle, Tippfehler, umbenanntes Team). Bis Dezember 2026 galt jede andere Halle als Verschiebung: alle Eingetragenen bekamen eine Nachricht und mussten erneut bestätigen. Das kostete WhatsApp-Nachrichten und die Geduld der Schiris, obwohl sich an ihrer Verfügbarkeit nichts ändert.

# What

- Nur ein anderes Datum, eine andere Uhrzeit oder eine Absage löst die Rückfrage mit Absage-Option aus ([Verschiebung](/domain/verschiebung.md)). Verglichen wird auf die Minute.
- Halle, Heim und Gast werden nur gespeichert: keine Nachricht, kein Zustand „verschoben“, keine neue Bestätigung.
- Heim und Gast sind im Formular „Spiel bearbeiten“ änderbar; der Knopf heißt „Speichern“.

Zuerst als Hotfix (PR #11) auf `main` ausgeliefert.

# Offen

Der CSV-Import erkennt Duplikate an Anpfiff, Heim und Gast. Wer Teams umbenennt und dieselbe CSV erneut importiert, bekommt das Spiel doppelt.

# Related

- [Nachrichten-Sparsamkeit](/domain/nachrichten-sparsamkeit.md)
- [CSV-Import und -Export](/architecture/csv-import-export.md)
