import { expect, test, type Page } from '@playwright/test';
import {
  auditCount,
  countGamesLike,
  createGame,
  dropGame,
  dropGamesLike,
  dropRefereeByPhone,
  hasQualification,
  passwordStateOf,
  markRelocated,
  placeReferee,
  resetAssignments,
  resetSettings,
  setOneGamePerDay,
  setQualificationDirect,
  upcomingGameIds,
  withdrawDeadline,
} from './db';
import { expectNoHorizontalScroll, formError, formSuccess, loginAs, SEED } from './helfer';

/**
 * Der Adminbereich im Browser.
 *
 * Der Schwerpunkt liegt auf dem, was der Review von Meilenstein 4 verlangt:
 * jede Aktion hinterlässt einen Eintrag im Prüfprotokoll, das Verschieben
 * erreicht Schiedsrichter und Ersatz, und der Import ist wiederholbar.
 */

const TESTMARKE = 'E2E-Testverein';

/**
 * Bezugspunkt einmal festgehalten: zwei Aufrufe im selben Test dürfen nicht
 * um Mitternacht auf verschiedene Kalendertage fallen — der zweite Import
 * würde sonst andere Spiele erzeugen statt Duplikate zu erkennen.
 */
const STARTED_AT = Date.now();

const csvFor = (dayOffset: number, suffix = '') => {
  const date = new Date(STARTED_AT + dayOffset * 24 * 60 * 60 * 1000);
  const german = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  return [
    'Datum;Zeit;Liga;Heim;Gast;Ort',
    `${german};10:00;U14;${TESTMARKE}${suffix};Gastverein;Testhalle`,
    `${german};12:00;U16;${TESTMARKE}2${suffix};Gastverein;Testhalle`,
  ].join('\n');
};

/**
 * Legt über die Zeile „neu" in der Schiedsrichter-Tabelle eine Person an.
 * Die Zeile erscheint erst mit `?neu=ja`; ihre Felder tragen eigene
 * Beschriftungen, weil „Kürzel" und „Telefonnummer" auch an jeder anderen
 * Zeile stehen.
 */
const neuePerson = async (
  page: Page,
  person: { vorname: string; nachname: string; kuerzel: string; telefon: string },
): Promise<void> => {
  await page.goto('/schiris?neu=ja');
  await page.getByLabel('Nachname der neuen Person').fill(person.nachname);
  await page.getByLabel('Vorname der neuen Person').fill(person.vorname);
  await page.getByLabel('Kürzel der neuen Person').fill(person.kuerzel);
  await page.getByLabel('Telefonnummer der neuen Person').fill(person.telefon);
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
};

test.describe('Adminbereich', () => {
  test.beforeEach(async () => {
    await resetAssignments();
    await dropGamesLike(`${TESTMARKE}%`);
    await resetSettings();
  });

  test.afterAll(async () => {
    await dropGamesLike(`${TESTMARKE}%`);
  });

  test('zeigt die Zahlen und alle Spieltage', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/uebersicht');

    await expect(page.getByRole('heading', { name: 'Spielübersicht', level: 1 })).toBeVisible();
    await expect(page.locator('.kpi-row li')).toHaveCount(4);
    await expect(page.getByText('Spiele geplant')).toBeVisible();
    await expect(page.locator('.matchday-title').first()).toBeVisible();
  });

  test('sperrt den Adminbereich für Schiedsrichter', async ({ page }) => {
    await loginAs(page, SEED.jonas.phone);
    for (const path of ['/uebersicht', '/meldungen', '/schiris', '/einstellungen']) {
      await page.goto(path);
      await expect(page, `${path} war erreichbar`).toHaveURL(/\/spiele/);
    }
  });

  test('führt Meldungen auf und lässt daraus handeln', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/meldungen');

    await expect(page.locator('.alert').first()).toBeVisible();
    // „Ersatz anfordern“ steht hier nicht mehr: es fragt einen eingetragenen
    // Ersatz, und die Meldung „Ersatz fehlt“ sagt gerade, dass keiner da ist.
    await expect(page.getByRole('button', { name: 'Ersatz anfordern' })).toHaveCount(0);

    // Erst die Rückfrage mit der Zahl der Empfänger, dann der Versand.
    const before = await auditCount('game.remind');
    await page.getByRole('link', { name: 'Erinnerung senden' }).first().click();
    await expect(page.locator('.banner')).toContainText(/angeschrieben/);
    expect(await auditCount('game.remind')).toBe(before);

    await page.locator('.banner').getByRole('button', { name: /^Ja, / }).click();
    await expect(formSuccess(page)).toContainText(/verschickt/);
    expect(await auditCount('game.remind')).toBe(before + 1);
  });

  test('bricht die Erinnerung ab, ohne etwas zu verschicken', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/meldungen');

    const before = await auditCount('game.remind');
    await page.getByRole('link', { name: 'Erinnerung senden' }).first().click();
    await page.locator('.banner').getByRole('link', { name: 'Abbrechen' }).click();

    await expect(page.locator('.banner')).toHaveCount(0);
    expect(await auditCount('game.remind')).toBe(before);
  });

  test('legt ein Spiel an', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/anlegen');

    const date = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await page.getByLabel('Datum').fill(date);
    await page.getByLabel('Uhrzeit').fill('10:30');
    await page.getByLabel('Ort / Halle').fill('Testhalle');
    await page.getByLabel('Heim', { exact: true }).fill(TESTMARKE);
    await page.getByLabel('Gast', { exact: true }).fill('Gastverein');
    await page.getByRole('button', { name: /Anlegen/ }).click();

    await expect(formSuccess(page)).toContainText(/angelegt/);
    expect(await countGamesLike(`${TESTMARKE}%`)).toBe(1);
    expect(await auditCount('game.create')).toBeGreaterThan(0);
  });

  test('importiert eine CSV und legt beim zweiten Mal nichts doppelt an', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/anlegen?tab=csv');

    await page.getByLabel('CSV einfügen').fill(csvFor(50));
    await page.getByRole('button', { name: 'Importieren' }).click();
    await expect(formSuccess(page)).toContainText(/2 Spiele importiert/);
    expect(await countGamesLike(`${TESTMARKE}%`)).toBe(2);

    await page.goto('/anlegen?tab=csv');
    await page.getByLabel('CSV einfügen').fill(csvFor(50));
    await page.getByRole('button', { name: 'Importieren' }).click();
    await expect(formSuccess(page)).toContainText(/gibt es schon/);
    expect(await countGamesLike(`${TESTMARKE}%`)).toBe(2);
  });

  test('meldet eine unbrauchbare CSV, statt etwas anzulegen', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/anlegen?tab=csv');

    await page.getByLabel('CSV einfügen').fill('Datum;Zeit\n01.02.2026;10:00');
    await page.getByRole('button', { name: 'Importieren' }).click();
    await expect(formError(page)).toContainText(/Kopfzeile/);
    expect(await countGamesLike(`${TESTMARKE}%`)).toBe(0);
  });

  test('verschiebt ein Spiel und informiert Schiedsrichter und Ersatz', async ({ page }) => {
    const game = (await upcomingGameIds())[0] ?? '';
    await placeReferee(game, 0, SEED.jonas.id);
    await placeReferee(game, 2, SEED.lena.id);

    await loginAs(page, SEED.nele.phone);
    await page.goto(`/bearbeiten?spiel=${game}`);

    await expect(page.getByRole('heading', { name: 'Spiel bearbeiten', level: 1 })).toBeVisible();
    await page.getByLabel('Uhrzeit').fill('16:45');
    await page.getByRole('button', { name: /Speichern/ }).click();

    // Zwei Beteiligte: der Schiedsrichter und der Ersatz.
    await expect(formSuccess(page)).toContainText(/2 Beteiligte/);
  });

  // spec: spiel-bearbeiten#form-shows-teams
  test('ändert Halle und Teams, ohne jemanden zu informieren', async ({ page }) => {
    // Eigenes Spiel: der Anpfiff aus now() hat Sekunden, die das Formular nicht kennt.
    const game = 'e2e-halle-teams';
    await createGame(game, 20);
    await placeReferee(game, 0, SEED.jonas.id);
    try {
      await loginAs(page, SEED.nele.phone);
      await page.goto(`/bearbeiten?spiel=${game}`);
      await expect(page.getByLabel('Heim', { exact: true })).toHaveValue('Testheim');
      await expect(page.getByLabel('Gast', { exact: true })).toHaveValue('Testgast');

      await page.getByLabel('Ort / Halle').fill('Neue Testhalle');
      await page.getByLabel('Heim', { exact: true }).fill('Neuheim');
      await page.getByRole('button', { name: 'Speichern', exact: true }).click();

      await expect(formSuccess(page)).toHaveText(/^Gespeichert\.$/);
      await expect(page.getByLabel('Heim', { exact: true })).toHaveValue('Neuheim');
    } finally {
      await dropGame(game);
    }
  });

  test('entfernt jemanden aus einem Spiel, ohne den Ersatz von selbst zu fragen', async ({ page }) => {
    const game = (await upcomingGameIds())[0] ?? '';
    await placeReferee(game, 0, SEED.jonas.id);
    await placeReferee(game, 2, SEED.lena.id);

    await loginAs(page, SEED.nele.phone);
    await page.goto(`/bearbeiten?spiel=${game}`);
    await page.getByRole('button', { name: 'Entfernen' }).first().click();

    await expect(formSuccess(page)).toContainText(/Ersatz anfordern/);
    expect(await auditCount('assignment.remove')).toBeGreaterThan(0);
  });

  test('gibt eine Frist für ein einzelnes Spiel frei', async ({ page }) => {
    const game = (await upcomingGameIds())[0] ?? '';

    await loginAs(page, SEED.nele.phone);
    await page.goto(`/bearbeiten?spiel=${game}`);
    await page.getByLabel(/Austragen für dieses Spiel freigeben/).check();
    /*
     * „Freigaben speichern“ und nicht „Speichern & Beteiligte informieren“:
     * die Freigaben haben ein eigenes Formular, seit ein Haken darin ein Spiel
     * versehentlich als verschoben eintragen und alle Beteiligten
     * benachrichtigen konnte.
     */
    await page.getByRole('button', { name: 'Freigaben speichern' }).click();
    await expect(formSuccess(page)).toBeVisible();
    await expect(page.getByText(/niemand benachrichtigt/)).toBeVisible();

    // Der Schiedsrichter kann sich jetzt austragen, obwohl die Frist abgelaufen ist.
    await loginAs(page, SEED.jonas.phone);
    await page.goto('/spiele');
    await page.getByRole('button', { name: 'Eintragen' }).first().click();
    await expect(formSuccess(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Austragen' }).first()).toBeEnabled();
  });

  test('bietet „zweites Spiel am selben Tag“ nur an, wenn die Regel gilt', async ({ page }) => {
    /*
     * Ist „ein Spiel pro Tag“ im Verein aus, darf ohnehin jeder mehrere
     * Spiele am Tag pfeifen — eine Ausnahme davon waere ein Haken ohne
     * Wirkung.
     */
    const game = (await upcomingGameIds())[0] ?? '';
    await loginAs(page, SEED.nele.phone);

    await setOneGamePerDay(false);
    await page.goto(`/bearbeiten?spiel=${game}`);
    await expect(page.getByLabel(/Austragen für dieses Spiel freigeben/)).toBeVisible();
    await expect(page.getByLabel(/Zweites Spiel am selben Tag/)).toHaveCount(0);

    await setOneGamePerDay(true);
    await page.goto(`/bearbeiten?spiel=${game}`);
    await expect(page.getByLabel(/Zweites Spiel am selben Tag/)).toBeVisible();
  });

  test('erteilt und entzieht eine Qualifikation', async ({ page }) => {
    // „Erwachsene" heißt seit der Bereinigung der Ligen „Senioren".
    await setQualificationDirect(SEED.jonas.id, 'Senioren', false);
    await loginAs(page, SEED.nele.phone);
    await page.goto('/schiris');

    await page
      .getByRole('button', { name: `Senioren für ${SEED.jonas.name} erteilen` })
      .click();
    await expect(formSuccess(page)).toContainText(/erteilt/);
    expect(await hasQualification(SEED.jonas.id, 'Senioren')).toBe(true);

    await page
      .getByRole('button', { name: `Senioren für ${SEED.jonas.name} entziehen` })
      .click();
    await expect(formSuccess(page)).toContainText(/entzogen/);
    expect(await hasQualification(SEED.jonas.id, 'Senioren')).toBe(false);
  });

  test('lehnt ein unbrauchbares Kürzel beim Anlegen ab', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await neuePerson(page, {
      vorname: 'Test',
      nachname: 'Person',
      kuerzel: 'X',
      telefon: '0151 55500777',
    });

    await expect(formError(page)).toContainText(/zwei bis vier Buchstaben/);
  });

  test('speichert Einstellungen und wirkt auf die Fristen', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/einstellungen');

    await page.getByLabel(/Austragen möglich bis/).fill('14');
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click();
    await expect(formSuccess(page)).toContainText(/gespeichert/);
    expect(await withdrawDeadline()).toBe(14);
  });

  test('lässt einen unsinnigen Wert gar nicht erst abschicken', async ({ page }) => {
    // Der Browser blockt den Wert schon am Feld. Die serverseitige Prüfung
    // greift trotzdem — sie ist gegen einen umgangenen Browser gerichtet und
    // in den Integrationstests belegt.
    await loginAs(page, SEED.nele.phone);
    await page.goto('/einstellungen');

    const field = page.getByLabel(/Austragen möglich bis/);
    await field.fill('400');
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click();

    expect(await field.evaluate((element: HTMLInputElement) => element.validity.valid)).toBe(false);
    expect(await withdrawDeadline()).toBe(21);
  });

  test('sagt, dass die Qualifikationsprüfung nicht abschaltbar ist', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/einstellungen');
    await expect(page.getByText(/lässt sich nicht abschalten/)).toBeVisible();
  });

  test('blendet vergangene Spiele auf Wunsch in die Übersicht ein', async ({ page }) => {
    /*
     * "Spiele nachpflegen" gibt es nicht mehr. Wer eine Besetzung im
     * Nachhinein korrigieren will, blendet die vergangenen Spiele hier ein
     * und bearbeitet sie wie jedes andere.
     */
    await loginAs(page, SEED.nele.phone);
    await page.goto('/uebersicht');

    await page.getByRole('link', { name: /Vergangene Spiele auch anzeigen/ }).click();
    await expect(page).toHaveURL(/zeitraum=alle/);
    await expect(page.getByRole('link', { name: /Nur kommende Spiele/ })).toBeVisible();
    await expect(page.getByText(/samt der vergangenen/)).toBeVisible();
  });

  test('der CSV-Export folgt dem eingestellten Zeitraum', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/uebersicht');
    await expect(page.getByRole('link', { name: 'Als CSV exportieren' })).toHaveAttribute(
      'href',
      /zeitraum=kommende/,
    );

    await page.goto('/uebersicht?zeitraum=alle');
    await expect(page.getByRole('link', { name: 'Als CSV exportieren' })).toHaveAttribute(
      'href',
      /zeitraum=alle/,
    );
  });

  test('den Bildschirm „Spiele nachpflegen“ gibt es nicht mehr', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/uebersicht');
    await expect(page.getByRole('link', { name: /nachpflegen/i })).toHaveCount(0);

    const antwort = await page.request.get('/nachpflegen');
    expect(antwort.status()).toBe(404);
  });

  test('zeigt eine verschobene Partie im Schiedsrichter-Bereich als Rückfrage', async ({ page }) => {
    const game = (await upcomingGameIds())[0] ?? '';
    await placeReferee(game, 0, SEED.jonas.id);
    await markRelocated(game);

    await loginAs(page, SEED.jonas.phone);
    await page.goto('/spiele');
    await expect(page.getByText(/Spiel verschoben/)).toBeVisible();
  });

  test('keiner der Adminbildschirme scrollt waagerecht', async ({ page }) => {
    // Sechs Seitenaufbauten in einem Test — in dieser Umgebung dauert das.
    test.slow();
    await loginAs(page, SEED.nele.phone);
    for (const path of ['/uebersicht', '/uebersicht?zeitraum=alle', '/meldungen', '/anlegen', '/schiris', '/einstellungen']) {
      await page.goto(path);
      await expectNoHorizontalScroll(page, path);
    }
  });

  /*
   * Dasselbe auf 320px.
   *
   * Das Handy-Profil dieser Suite ist ein Pixel 7 mit 412px. Dort passte die
   * Ueberschrift noch; auf 320px war "Schiedsrichter" in 42px breiter als seine
   * Spalte und zog die Seite um 14px hinaus, die Spieluebersicht um 10px.
   */
  test('auch auf 320px bleibt kein Adminbildschirm hinter dem Rand', async ({ page }) => {
    test.slow();
    await loginAs(page, SEED.nele.phone);
    await page.setViewportSize({ width: 320, height: 568 });
    for (const path of ['/uebersicht', '/uebersicht?zeitraum=alle', '/meldungen', '/anlegen', '/schiris', '/einstellungen']) {
      await page.goto(path);
      await expectNoHorizontalScroll(page, path);
    }
  });

  /*
   * Der Rahmen der Schiedsrichter-Tabelle darf nie hoeher werden als das
   * Fenster.
   *
   * Daran haengt der ganze Zweck: der waagerechte Balken sitzt an seiner
   * Unterkante, und nur eine Unterkante, die ins Fenster passt, laesst sich
   * erreichen. Vorher war der Rahmen so hoch wie die Tabelle — bei
   * sechsunddreissig Personen 1943px, und der Balken lag 1408px unter dem Rand.
   *
   * Geprueft wird die zugesicherte Hoehe und nicht die gemessene: mit den sechs
   * Personen aus dem Seed ist die Tabelle ohnehin kurz, und ein Test, der nur
   * bei vielen Zeilen etwas aussagt, sagt hier nichts.
   */
  test('haelt die Schiedsrichter-Tabelle im Fenster', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/schiris');

    const pane = page.locator('.scroll-pane');
    await expect(pane).toBeVisible();

    const mass = await pane.evaluate((element) => ({
      maxHoehe: Number.parseFloat(getComputedStyle(element).maxHeight),
      fenster: window.innerHeight,
      kopf: getComputedStyle(element.querySelector('thead th')!).position,
    }));

    expect(
      mass.maxHoehe,
      `Der Rahmen darf hoechstens ${mass.fenster}px hoch werden, zugesichert sind ${mass.maxHoehe}px`,
    ).toBeLessThanOrEqual(mass.fenster);
    // Wer im Rahmen nach unten scrollt, soll die Spaltenkoepfe behalten.
    expect(mass.kopf).toBe('sticky');
  });

  /*
   * Die Ordnung der Verwaltungsliste: Admins zuerst, danach nach Nachnamen.
   *
   * Der Seed liefert Baumann (Admin), Brandt, Faerber, Keller, Silva, Yildiz.
   * Ohne Sortierung kaeme die Reihenfolge aus der Datenbank, und die ist keine.
   */
  test('sortiert die Schiedsrichter: Admins zuerst, dann nach Nachnamen', async ({ page }) => {
    await loginAs(page, SEED.nele.phone);
    await page.goto('/schiris');

    const nachnamen = await page
      .locator('tbody tr input[name="nachname"]')
      .evaluateAll((felder) => felder.map((feld) => (feld as HTMLInputElement).value));
    expect(nachnamen).toEqual(['Baumann', 'Brandt', 'Färber', 'Keller', 'Silva', 'Yildiz']);

    const rollen = await page
      .locator('tbody tr select[name="rolle"]')
      .evaluateAll((felder) => felder.map((feld) => (feld as HTMLSelectElement).value));
    expect(rollen[0], 'die Adminzeile steht oben').toBe('admin');
    expect(rollen.slice(1).every((rolle) => rolle === 'referee')).toBe(true);
  });
});

/**
 * Der Weg eines neuen Kontos: anlegen, mit dem Start-Passwort anmelden, sofort
 * ein eigenes setzen. Regeln 35, 37 und 40.
 *
 * Absichtlich als einer zusammenhängender Ablauf und nicht als drei Tests: die
 * drei Schritte hängen aneinander, und getrennt geprüft ließe sich die Lücke
 * dazwischen — „angelegt, aber nie zum Wechsel gezwungen" — nicht sehen.
 */
test.describe('Ein neues Konto von Anfang bis Ende', () => {
  const NEU = {
    name: 'Friedrich Merz',
    firstName: 'Friedrich',
    surname: 'Merz',
    initials: 'FME',
    phone: '0159 20260825',
    phoneE164: '+4915920260825',
    start: 'friedrichmerz',
    eigenes: 'basketball ist schön',
  };

  test.beforeEach(async () => {
    await dropRefereeByPhone(NEU.phoneE164);
  });

  test.afterAll(async () => {
    await dropRefereeByPhone(NEU.phoneE164);
  });

  const anlegen = async (page: Page): Promise<void> => {
    await loginAs(page, SEED.nele.phone);
    await neuePerson(page, {
      vorname: NEU.firstName,
      nachname: NEU.surname,
      kuerzel: NEU.initials,
      telefon: NEU.phone,
    });
  };

  const anmelden = async (page: Page, password: string): Promise<void> => {
    await page.context().clearCookies();
    await page.goto('/anmelden');
    await page.getByLabel('Telefonnummer').fill(NEU.phone);
    await page.getByLabel('Passwort').fill(password);
    await page.getByRole('button', { name: 'Anmelden' }).click();
  };

  test('nennt beim Anlegen das Start-Passwort und erzwingt danach ein eigenes', async ({ page }) => {
    await anlegen(page);
    await expect(formSuccess(page)).toContainText(/angelegt/);

    /*
     * Regel 35: Das Start-Passwort steht in der Tabelle — es folgt aus dem
     * Namen und liegt nirgends gespeichert. In der Adresse steht es nicht:
     * dort landete es im Verlauf des Browsers und im Zugriffsprotokoll.
     */
    await expect(page.getByText(NEU.start)).toBeVisible();
    expect(page.url()).not.toContain(NEU.start);

    await anmelden(page, NEU.start);

    // Regel 37: Es geht auf die Passwortseite und nirgendwo sonst hin.
    await expect(page).toHaveURL(/\/passwort$/);
    await expect(page.getByRole('heading', { name: 'Passwort festlegen' })).toBeVisible();

    // Und der Rest der App bleibt zu, auch wenn man die Adresse eintippt.
    for (const path of ['/kalender', '/spiele', '/profil']) {
      await page.goto(path);
      await expect(page, `${path} war trotz Start-Passwort erreichbar`).toHaveURL(/\/passwort$/);
    }

    await page.getByLabel('Start-Passwort').fill(NEU.start);
    await page.getByLabel('Neues Passwort', { exact: true }).fill(NEU.eigenes);
    await page.getByLabel('Neues Passwort wiederholen').fill(NEU.eigenes);
    await page.getByRole('button', { name: 'Passwort speichern' }).click();

    // Jetzt geht es weiter — und zwar dorthin, wo jeder nach dem Login landet.
    await expect(page.getByRole('heading', { name: /Kalender/, level: 1 })).toBeVisible();

    const state = await passwordStateOf(NEU.phoneE164);
    expect(state.own, 'kein eigenes Passwort vermerkt').toBe(true);
    expect(state.expires, 'die Frist des Start-Passworts steht noch').toBeNull();
  });

  test('lässt einen Admin zurücksetzen — danach gilt wieder das Start-Passwort', async ({ page }) => {
    await anlegen(page);
    await anmelden(page, NEU.start);
    await page.getByLabel('Start-Passwort').fill(NEU.start);
    await page.getByLabel('Neues Passwort', { exact: true }).fill(NEU.eigenes);
    await page.getByLabel('Neues Passwort wiederholen').fill(NEU.eigenes);
    await page.getByRole('button', { name: 'Passwort speichern' }).click();
    await expect(page.getByRole('heading', { name: /Kalender/, level: 1 })).toBeVisible();

    // Regel 40: Der Admin setzt zurück.
    await loginAs(page, SEED.nele.phone);
    await page.goto('/schiris');
    await page
      .getByRole('button', { name: `Passwort von ${NEU.name} zurücksetzen` })
      .click();
    await expect(formSuccess(page)).toContainText(/Zurückgesetzt/);
    await expect(page.getByText(NEU.start)).toBeVisible();
    expect(page.url()).not.toContain(NEU.start);
    expect(await auditCount('referee.password-reset')).toBeGreaterThan(0);

    // Das eigene Passwort gilt nicht mehr …
    await anmelden(page, NEU.eigenes);
    await expect(formError(page)).toContainText(/stimmt nicht/);

    // … das Start-Passwort wieder, und der Zwang steht erneut.
    await anmelden(page, NEU.start);
    await expect(page).toHaveURL(/\/passwort$/);
  });
});
