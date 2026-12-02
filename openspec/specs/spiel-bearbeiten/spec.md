# spiel-bearbeiten Specification

## Purpose
Defines what an admin edit of a game changes for the referees and substitutes assigned to it: which edits ask them to confirm again and which are only saved.

## Requirements

### Requirement: Only a new kickoff asks for re-confirmation

The system SHALL send every referee and substitute assigned to a game the relocation message with the option to decline, mark the game as moved and increase its relocation counter, when an admin changes the game's date or time. The kickoff SHALL be compared to the minute.

#### Scenario: Time changed

- **WHEN** an admin moves a game with a referee and a substitute to another day
- **THEN** both receive one relocation message with the option to decline and the game is marked as moved

#### Scenario: Time and venue changed together

- **WHEN** an admin changes the date and the venue of a game in one save
- **THEN** each assigned person receives exactly one relocation message

#### Scenario: Seconds do not count as a move

- **WHEN** the stored kickoff differs from the form value only in seconds and the admin saves
- **THEN** no relocation message is sent and the stored kickoff stays unchanged

### Requirement: Venue and teams are saved silently

The system SHALL save a changed venue, home team or away team without sending any message, without changing the game's state and without increasing its relocation counter. The new values SHALL show everywhere the game is displayed.

#### Scenario: Venue changed

- **WHEN** an admin changes only the venue of a game with assigned referees
- **THEN** the new venue is stored, no message is queued and the referees are not asked to confirm again

#### Scenario: Teams changed

- **WHEN** an admin changes home and away of a game with assigned referees
- **THEN** the new teams are stored, no message is queued and the game's state and relocation counter stay as they were

#### Scenario: Empty team rejected

- **WHEN** an admin saves the game with an empty home or away field
- **THEN** the system rejects the save with an error and changes nothing

### Requirement: Teams are editable in the game form

The system SHALL offer the fields "Heim" and "Gast" in the admin's game edit form, pre-filled with the stored values.

#### Scenario: Form shows teams

- **WHEN** an admin opens the edit form of a game
- **THEN** the form shows "Heim" and "Gast" with the game's current teams
