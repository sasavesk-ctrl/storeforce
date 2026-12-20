import { expect, test, type Locator, type Page } from "@playwright/test";
import { accounts, expectOnPath, login } from "./helpers";

/*
 * Etappe 5: Planung I. Neue Schichten entstehen in KW 6/2027 (leere Woche) und werden am Ende
 * jedes Tests wieder gelöscht; die Demo-Daten in KW 52/2026 werden nur gelesen.
 */

const zhBhf = "00000000-0000-4000-d000-000000000001";
const mia = "00000000-0000-4000-f000-000000000902";
const sandra = "00000000-0000-4000-f000-000000000901";
const testWeek = `/planung?filiale=${zhBhf}&woche=2027-W06`;
const demoWeek = `/planung?filiale=${zhBhf}&woche=2026-W52`;

function acceptDialogs(page: Page) {
  page.on("dialog", (d) => d.accept());
}

async function openPlan(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("week-plan")).toBeVisible();
}

const cell = (page: Page, employee: string | null, day: string) =>
  (employee ? page.locator(`[data-testid=plan-row][data-employee="${employee}"]`) : page.getByTestId("open-row")).locator(`td[data-day="${day}"]`);

async function addShift(page: Page, target: Locator) {
  await target.getByTestId("add-shift").click();
  const dialog = page.getByTestId("shift-dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function save(page: Page, dialog: Locator) {
  await dialog.getByRole("button", { name: "Schicht speichern" }).click();
  await expect(dialog).toBeHidden();
}

async function deleteCard(page: Page, card: Locator) {
  await card.click();
  const dialog = page.getByTestId("shift-dialog");
  await dialog.getByRole("button", { name: "Schicht löschen" }).click();
  await expect(dialog).toBeHidden();
}

test("Shopleiter plant eine Schicht mit Vorlage; Pause und Stunden stimmen", async ({ page }) => {
  acceptDialogs(page);
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await openPlan(page, testWeek);
  await expect(page.getByTestId("plan-week")).toContainText("KW 6");

  // Pausenvorschlag ohne Vorlage: 09:00–18:00 → 30 Min.
  let dialog = await addShift(page, cell(page, mia, "2027-02-08"));
  await dialog.getByLabel("Beginn").fill("09:00");
  await dialog.getByLabel("Ende").fill("18:00");
  await expect(dialog.getByLabel("Pause (Minuten)")).toHaveValue("30");
  await expect(dialog).toContainText("8 h 30 min Arbeitszeit");
  await page.keyboard.press("Escape");

  // Mit Vorlage „Früh“
  dialog = await addShift(page, cell(page, mia, "2027-02-08"));
  await dialog.getByLabel("Vorlage").selectOption({ label: "Früh (08:00–14:00)" });
  await expect(dialog.getByLabel("Pause (Minuten)")).toHaveValue("15");
  await expect(dialog.getByTestId("shift-conflicts")).toContainText("Keine Konflikte gefunden.");
  await save(page, dialog);

  const card = cell(page, mia, "2027-02-08").getByTestId("shift-card");
  await expect(card).toContainText("08:00–14:00");
  await expect(card).toContainText("Früh");
  await expect(page.locator(`[data-testid=plan-row][data-employee="${mia}"]`).getByTestId("row-hours")).toContainText("5,8 / 25,2 h");

  await deleteCard(page, card);
  await expect(cell(page, mia, "2027-02-08").getByTestId("shift-card")).toHaveCount(0);
});

test("Doppelbuchung wird im Dialog gezeigt und sperrt das Speichern", async ({ page }) => {
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await openPlan(page, demoWeek);

  const dialog = await addShift(page, cell(page, sandra, "2026-12-22"));
  await dialog.getByLabel("Beginn").fill("12:00");
  await dialog.getByLabel("Ende").fill("15:00");
  const conflicts = dialog.getByTestId("shift-conflicts");
  await expect(conflicts).toContainText("Gesperrt: Bereits eingeplant von 09:00 bis 18:30");
  await expect(dialog.getByRole("button", { name: "Schicht speichern" })).toBeDisabled();
});

test("Zu kurze Ruhezeit: speichern geht, die Schicht trägt ein Warnzeichen", async ({ page }) => {
  acceptDialogs(page);
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await openPlan(page, testWeek);

  let dialog = await addShift(page, cell(page, mia, "2027-02-08"));
  await dialog.getByLabel("Beginn").fill("14:30");
  await dialog.getByLabel("Ende").fill("20:30");
  await save(page, dialog);

  dialog = await addShift(page, cell(page, mia, "2027-02-09"));
  await dialog.getByLabel("Beginn").fill("07:00");
  await dialog.getByLabel("Ende").fill("12:00");
  await expect(dialog.getByTestId("shift-conflicts")).toContainText("Warnung: Ruhezeit nur 10,5 h (mindestens 11 h)");
  await expect(dialog.getByRole("button", { name: "Schicht speichern" })).toBeEnabled();
  await save(page, dialog);

  const tuesday = cell(page, mia, "2027-02-09").getByTestId("shift-card");
  await expect(tuesday).toHaveAttribute("data-severity", "warning");
  await expect(tuesday).toContainText("Ruhezeit nur 10,5 h");
  await expect(page.getByTestId("plan-status")).toContainText("2 Warnungen");

  await deleteCard(page, tuesday);
  await deleteCard(page, cell(page, mia, "2027-02-08").getByTestId("shift-card"));
  await expect(page.getByTestId("plan-status")).toContainText("Keine Warnungen");
});

test("Offene Schicht wird einem Mitarbeiter zugewiesen", async ({ page }) => {
  acceptDialogs(page);
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await openPlan(page, testWeek);

  const dialog = await addShift(page, cell(page, null, "2027-02-10"));
  await dialog.getByLabel("Vorlage").selectOption({ label: "Mittel (10:00–16:00)" });
  await expect(dialog.getByLabel("Mitarbeiter")).toHaveValue("");
  await save(page, dialog);
  const openCard = cell(page, null, "2027-02-10").getByTestId("shift-card");
  await expect(openCard).toContainText("Offen");

  await openCard.click();
  const edit = page.getByTestId("shift-dialog");
  await edit.getByLabel("Mitarbeiter").selectOption({ label: "Mia Mitarbeiterin" });
  await save(page, edit);
  await expect(cell(page, null, "2027-02-10").getByTestId("shift-card")).toHaveCount(0);
  const assigned = cell(page, mia, "2027-02-10").getByTestId("shift-card");
  await expect(assigned).toContainText("10:00–16:00");

  await deleteCard(page, assigned);
});

test("Tagesansicht zeigt die Schichten als Balken und markiert Lücken", async ({ page }) => {
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await openPlan(page, demoWeek);
  await page.getByRole("navigation", { name: "Tage der Woche" }).getByRole("link", { name: "Do 24.12." }).click();
  await expect(page).toHaveURL(/tag=2026-12-24/);
  const view = page.getByTestId("day-view");
  await expect(view).toContainText("Donnerstag, 24.12.2026");
  await expect(view.getByTestId("day-bar")).toHaveCount(7);
  await expect(view.locator("[data-testid=coverage-slot][data-gap=true]")).not.toHaveCount(0);
  await expect(view.getByTestId("coverage")).toContainText("1 Lücke während der Öffnungszeit");
});

test("Vorlagen und Planungsregeln: Shopleiter pro Filiale, Company Admin fürs Unternehmen", async ({ page }) => {
  const stamp = Date.now() % 100000;
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await page.goto(`/planung?filiale=${zhBhf}`);
  await page.getByRole("button", { name: "Vorlagen verwalten" }).click();
  await expectOnPath(page, "/planung/vorlagen");

  const local = page.getByTestId("location-templates");
  await local.getByRole("button", { name: "Vorlage hinzufügen" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(`Inventur ${stamp}`);
  await dialog.getByLabel("Beginn").fill("06:00");
  await dialog.getByLabel("Ende").fill("12:00");
  await dialog.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(dialog).toBeHidden();
  const row = local.getByTestId("template-row").filter({ hasText: `Inventur ${stamp}` });
  await expect(row).toContainText("06:00–12:00");
  // Unternehmensvorlagen nur lesen
  await expect(page.getByTestId("company-templates").getByRole("button")).toHaveCount(0);

  // Aufräumen: deaktivieren
  await row.getByRole("button", { name: `Vorlage Inventur ${stamp} bearbeiten` }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Aktiv").uncheck();
  await dialog.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(dialog).toBeHidden();
  await expect(local.locator("ul").first().getByTestId("template-row").filter({ hasText: `Inventur ${stamp}` })).toHaveCount(0);

  // Company Admin: Regel und Unternehmensvorlage
  await page.context().clearCookies();
  await login(page, accounts.companyAdmin.email, accounts.companyAdmin.password);
  await expectOnPath(page, "/dashboard");
  await page.goto("/administration");
  await page.waitForLoadState("networkidle");
  const rules = page.getByTestId("planning-rules");
  await rules.getByLabel("Schwelle für Stundenabweichung (%)").fill("15");
  await rules.getByRole("button", { name: "Speichern" }).click();
  await expect(rules.getByRole("status")).toContainText("Gespeichert");
  await page.reload();
  await expect(page.getByTestId("planning-rules").getByLabel("Schwelle für Stundenabweichung (%)")).toHaveValue("15");
  await page.getByTestId("planning-rules").getByLabel("Schwelle für Stundenabweichung (%)").fill("10");
  await page.getByTestId("planning-rules").getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("planning-rules").getByRole("status")).toContainText("Gespeichert");

  const company = page.getByTestId("company-templates");
  await company.getByRole("button", { name: "Vorlage hinzufügen" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(`Abend ${stamp}`);
  await dialog.getByLabel("Beginn").fill("16:00");
  await dialog.getByLabel("Ende").fill("00:00");
  await dialog.getByLabel("Pause (Minuten)").fill("30");
  await dialog.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(dialog).toBeHidden();
  const abend = company.getByTestId("template-row").filter({ hasText: `Abend ${stamp}` });
  await expect(abend).toContainText("16:00–24:00");
  await abend.getByRole("button", { name: `Vorlage Abend ${stamp} bearbeiten` }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Aktiv").uncheck();
  await dialog.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(dialog).toBeHidden();
});

test("Shop-Mitarbeiterin hat keinen Zugang zur Planung", async ({ page }) => {
  await login(page, accounts.shopEmployee.email, accounts.shopEmployee.password);
  await expectOnPath(page, "/meine-schichten");
  await page.goto("/planung");
  await expectOnPath(page, "/kein-zugriff");
});
