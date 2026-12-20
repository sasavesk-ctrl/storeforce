import { expect, test, type Page } from "@playwright/test";
import { accounts, expectOnPath, login, nodes } from "./helpers";

/*
 * Etappe 4: Standorte. Die Tests räumen hinter sich auf (neuer Öffnungszeiten-Satz, Ausnahme,
 * Feiertagswahl), damit sie ohne Zurücksetzen der Datenbank wiederholbar sind.
 */

const zhAlt = `/standorte/${nodes.zhAltstetten}`;

/** Heute plus n Tage in Zürich als ISO-Datum */
function zurichDate(days = 0) {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(d);
}
const ch = (iso: string) => iso.split("-").reverse().join(".");

function acceptDialogs(page: Page) {
  page.on("dialog", (d) => d.accept());
}

async function openZhAlt(page: Page) {
  await page.goto(zhAlt);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Zürich Altstetten" })).toBeVisible();
}

test("Regionalleiter pflegt Stammdaten und Öffnungszeiten ab Datum", async ({ page }) => {
  acceptDialogs(page);
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await page.goto("/standorte");
  await expect(page.getByTestId("locations-count")).toContainText("6 Standorte");
  await page.getByTestId("locations-table").getByRole("link", { name: "Zürich Altstetten" }).click();
  await expect(page.getByRole("heading", { name: "Zürich Altstetten" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  // Stammdaten
  const details = page.getByTestId("location-details");
  const street = `Badenerstrasse ${Date.now() % 900}`;
  await details.getByLabel("Strasse").fill(street);
  await details.getByLabel("Vorlaufzeit (Min.)").fill("45");
  await details.getByRole("button", { name: "Stammdaten speichern" }).click();
  await expect(details.getByRole("status")).toContainText("Gespeichert");
  await expect(page.getByRole("heading", { name: "Zürich Altstetten" }).locator("..")).toContainText(street);

  // Neuer Satz ab Datum (weit in der Zukunft, wird am Ende wieder gelöscht)
  await page.getByRole("button", { name: "Neue Öffnungszeiten ab Datum" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Gültig ab").fill("2030-11-01");
  await dialog.getByLabel("Samstag bis").fill("16:00");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog).toBeHidden();

  const sets = page.getByTestId("hours-set");
  await expect(sets).toHaveCount(2);
  await expect(sets.nth(0)).toContainText("Ab 01.11.2030");
  await expect(sets.nth(0)).toContainText("Geplant");
  await expect(sets.nth(0)).toContainText("09:00–16:00");
  await expect(sets.nth(1)).toContainText("bis 31.10.2030");
  await expect(sets.nth(1)).toContainText("Gesperrt");
  await expect(sets.nth(1).getByRole("button")).toHaveCount(0);

  // Aufräumen
  await sets.nth(0).getByRole("button", { name: "Öffnungszeiten löschen" }).click();
  await expect(sets).toHaveCount(1);
});

test("Ausnahme erscheint in der Vorschau, Feiertag lässt sich öffnen", async ({ page }) => {
  acceptDialogs(page);
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await openZhAlt(page);

  // Inventur in drei Tagen
  const day = zurichDate(3);
  await page.getByRole("button", { name: "Ausnahme erfassen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Bezeichnung").fill("Inventur");
  await dialog.getByLabel("Datum").fill(day);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog).toBeHidden();
  const previewDay = page.locator(`[data-testid=preview-day][data-day="${day}"]`);
  await expect(previewDay).toContainText("Inventur");
  await expect(previewDay).toContainText("Geschlossen");
  await expect(page.getByTestId("exception-row").filter({ hasText: "Inventur" })).toContainText(ch(day));

  // Stephanstag mit abweichenden Zeiten öffnen
  const stephan = page.getByTestId("holiday-row").filter({ hasText: "Stephanstag" });
  await expect(stephan).toContainText("Geschlossen · automatisch");
  await stephan.getByRole("button", { name: "Stephanstag ändern" }).click();
  const hol = page.getByRole("dialog");
  await hol.getByLabel("Geöffnet mit abweichenden Zeiten").check();
  await hol.getByLabel("Bis", { exact: true }).fill("15:00");
  await hol.getByRole("button", { name: "Speichern" }).click();
  await expect(hol).toBeHidden();
  await expect(stephan).toContainText("Geöffnet 10:00–15:00");

  // Aufräumen
  await stephan.getByRole("button", { name: "Stephanstag ändern" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: /^Geschlossen/ }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
  await expect(stephan).toContainText("Geschlossen · automatisch");
  await page.getByRole("button", { name: "Inventur löschen" }).click();
  await expect(page.getByTestId("exception-row").filter({ hasText: "Inventur" })).toHaveCount(0);
});

test("Shopleiter sieht seine Filialen nur lesend", async ({ page }) => {
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await page.goto("/standorte");
  await page.waitForLoadState("networkidle");
  // nur die eigenen Filialen (höchstens zwei), keine fremden
  const table = page.getByTestId("locations-table");
  await expect(table.getByRole("link")).not.toHaveCount(0);
  await expect(table).not.toContainText("BE-BHF");
  await page.goto(`/standorte/00000000-0000-4000-d000-000000000001`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Zürich Bahnhofstrasse" })).toBeVisible();
  await expect(page.getByTestId("location-details").getByLabel("Strasse")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Stammdaten speichern" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ausnahme erfassen" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Neue Öffnungszeiten ab Datum" })).toHaveCount(0);
  await expect(page.getByTestId("holiday-row").first()).toBeVisible();
  await page.goto(zhAlt);
  await expectOnPath(page, zhAlt); // fremde Filiale: nicht gefunden
  await expect(page.getByRole("heading", { name: "Zürich Altstetten" })).toHaveCount(0);
});

test("Shop-Mitarbeiterin sieht ihre Filiale im Profil", async ({ page }) => {
  await login(page, accounts.shopEmployee.email, accounts.shopEmployee.password);
  await expectOnPath(page, "/meine-schichten");
  await page.goto("/profil");
  const mine = page.getByTestId("my-location");
  await expect(mine).toContainText("Zürich Bahnhofstrasse");
  await expect(mine).toContainText("8001 Zürich");
  await expect(mine.getByTestId("preview-day")).toHaveCount(7);
  await page.goto("/standorte");
  await expectOnPath(page, "/kein-zugriff");
});
