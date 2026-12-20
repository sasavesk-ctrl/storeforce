import { expect, test, type Page } from "@playwright/test";
import { accounts, expectOnPath, login, mailLink, mailpit, signOutVia } from "./helpers";

/*
 * Etappe 3: Mitarbeiter & Konten. Mitarbeiter werden nie gelöscht; die Tests verwenden
 * eindeutige Namen und deaktivieren ihre Testpersonen am Ende wieder.
 */

const stamp = () => Date.now().toString().slice(-7);

/** Bestätigungsdialoge (Deaktivieren, neues Passwort) annehmen */
function acceptDialogs(page: Page) {
  page.on("dialog", (d) => d.accept());
}

async function createEmployee(page: Page, data: { first: string; last: string; email: string; anchor: string; pensum?: string; hourly?: boolean }) {
  await page.goto("/mitarbeiter/neu");
  await page.waitForLoadState("networkidle");
  const form = page.getByTestId("employee-form");
  await form.getByLabel("Vorname").fill(data.first);
  await form.getByLabel("Nachname").fill(data.last);
  await form.getByLabel("Verankerung").selectOption({ label: data.anchor });
  await form.getByLabel("E-Mail").fill(data.email);
  await form.getByLabel("Eintritt").fill("2026-01-01");
  if (data.hourly) await form.getByLabel("Anstellungsart").selectOption("hourly");
  else await form.getByLabel("Pensum in %").fill(data.pensum ?? "100");
  await form.getByRole("button", { name: "Mitarbeiter erfassen" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Mitarbeiter erfasst" })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function setPassword(page: Page, password: string) {
  await expectOnPath(page, "/passwort-setzen");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Neues Passwort").fill(password);
  await page.getByLabel("Passwort wiederholen").fill(password);
  await page.getByRole("button", { name: "Passwort speichern" }).click();
}

test("Regionalleiter erfasst Mitarbeiter mit Konto; Login, Profil, Passwort erneuern und Austritt", async ({ page }) => {
  acceptDialogs(page);
  const s = stamp();
  const email = `test.${s}@beispiel.test`;

  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await createEmployee(page, { first: "Tea", last: `Test${s}`, email, anchor: "ZH-ALT · Zürich Altstetten", pensum: "80" });
  const detailUrl = page.url().replace("?neu=1", "");

  // Konto mit temporärem Passwort; es bleibt nach dem Speichern sichtbar
  const account = page.getByTestId("create-account");
  await expect(account.getByLabel("E-Mail für das Login")).toHaveValue(email);
  await account.getByRole("button", { name: "Konto erstellen" }).click();
  const tempPassword = (await page.getByTestId("temp-password").textContent())!.trim();
  expect(tempPassword).toMatch(/^[A-Za-z2-9-]{17}$/);
  await expect(page.getByTestId("account-panel")).toContainText("Temporäres Passwort");
  // Rolle Shop-Mitarbeiter automatisch aus der Verankerung (E66)
  await expect(page.getByTestId("roles")).toContainText("automatisch aus der Verankerung");
  await signOutVia(page);

  // Erster Login: eigenes Passwort, Startseite „Meine Schichten“
  await login(page, email, tempPassword);
  const ownPassword = `Eigen-${s}-pw`;
  await setPassword(page, ownPassword);
  await expectOnPath(page, "/meine-schichten");

  // Mein Profil: Daten lesen und Passwort ändern
  await page.goto("/profil");
  await expect(page.getByTestId("profile-employment")).toHaveText("80 % = 33.6 h pro Woche");
  const changed = `Geaendert-${s}-pw`;
  const pw = page.getByTestId("change-password");
  await pw.getByLabel("Bisheriges Passwort").fill(ownPassword);
  await pw.locator("#password").fill(changed);
  await pw.getByLabel("Neues Passwort bestätigen").fill(changed);
  await pw.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(page.getByText("Dein Passwort wurde geändert.")).toBeVisible();
  await signOutVia(page);

  // Führungskraft erneuert das Passwort: das bisherige gilt nicht mehr (E23)
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await page.goto(detailUrl);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Neues temporäres Passwort" }).click();
  const renewed = (await page.getByTestId("temp-password").textContent())!.trim();
  expect(renewed).not.toBe(tempPassword);

  // Austritt per Deaktivierung: Login endet (E69)
  await page.getByRole("button", { name: "Deaktivieren" }).click();
  await expect(page.getByRole("button", { name: "Reaktivieren" })).toBeVisible();
  await expect(page.getByTestId("account-panel")).toContainText("Gesperrt");
  await signOutVia(page);

  await login(page, email, changed);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("E-Mail oder Passwort ist falsch");
  await login(page, email, renewed);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Dieser Zugang ist deaktiviert");
});

test("Einladung per E-Mail: Link aus dem Testpostfach führt zum eigenen Passwort", async ({ page, request }) => {
  acceptDialogs(page);
  const s = stamp();
  const email = `einladung.${s}@beispiel.test`;
  await request.delete(`${mailpit}/messages`);

  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await createEmployee(page, { first: "Ida", last: `Einladung${s}`, email, anchor: "Pool Region Ost", hourly: true });
  const detailUrl = page.url().replace("?neu=1", "");

  const account = page.getByTestId("create-account");
  await account.getByLabel("Einladung per E-Mail").check();
  await account.getByRole("button", { name: "Konto erstellen" }).click();
  await expect(page.getByText(`Einladung an ${email} gesendet.`)).toBeVisible();
  await expect(page.getByTestId("account-panel")).toContainText("Eingeladen");
  await signOutVia(page);

  const link = await mailLink(request, email);
  await page.goto(link);
  await setPassword(page, `Einladung-${s}-pw`);
  // Pool-Mitarbeiter ohne Rolle: Startseite „Meine Schichten“
  await expectOnPath(page, "/meine-schichten");
  await signOutVia(page);

  // Aufräumen
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await page.goto(detailUrl);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Deaktivieren" }).click();
  await expect(page.getByRole("button", { name: "Reaktivieren" })).toBeVisible();
});

test("Pensumänderung ab Datum: Historie, älterer Eintrag gesperrt", async ({ page }) => {
  acceptDialogs(page);
  const s = stamp();
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await createEmployee(page, { first: "Hans", last: `Historie${s}`, email: `historie.${s}@beispiel.test`, anchor: "WI-STA · Winterthur Stadt", pensum: "100" });

  await page.getByRole("button", { name: "Neue Anstellung ab Datum" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Gültig ab").fill("2027-03-01");
  await dialog.getByLabel("Pensum in %").fill("60");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog).toBeHidden();

  const rows = page.getByTestId("term-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("60 %");
  await expect(rows.nth(0)).toContainText("ab 01.03.2027");
  await expect(rows.nth(1)).toContainText("100 %");
  await expect(rows.nth(1)).toContainText("01.01.2026 bis 28.02.2027");
  await expect(rows.nth(1)).toContainText("Gesperrt");
  await expect(rows.nth(1).getByRole("button")).toHaveCount(0);

  await page.getByRole("button", { name: "Deaktivieren" }).click();
  await expect(page.getByRole("button", { name: "Reaktivieren" })).toBeVisible();
});

test("Shopleiter sieht seine Mitarbeiter nur lesend", async ({ page }) => {
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await page.goto("/mitarbeiter");
  await page.waitForLoadState("networkidle");
  // Der Bereichswähler schränkt die Liste ein; ein anderer Test wechselt ihn
  const scope = page.getByTestId("scope");
  if (!(await scope.textContent())?.includes("Bahnhofstrasse")) {
    await scope.click();
    await page.getByRole("menuitem", { name: "Zürich Bahnhofstrasse" }).click();
    await expect(scope).toHaveText("Zürich Bahnhofstrasse");
  }
  await expect(page.getByTestId("people-count")).toContainText("Zürich Bahnhofstrasse");
  await expect(page.getByRole("link", { name: "Mitarbeiter erfassen" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Konto ohne Mitarbeiter" })).toHaveCount(0);
  const table = page.getByTestId("people-table");
  await expect(table.getByRole("link", { name: "Mia Mitarbeiterin" })).toBeVisible();
  // keine fremde Filiale (Bern)
  await expect(table).not.toContainText("BE-BHF");

  await table.getByRole("link", { name: "Mia Mitarbeiterin" }).click();
  await expect(page.getByTestId("person-name")).toHaveText("Mia Mitarbeiterin");
  await expect(page.getByLabel("Vorname")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Deaktivieren" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Neues temporäres Passwort" })).toHaveCount(0);
  await page.goto("/mitarbeiter/neu");
  await expectOnPath(page, "/kein-zugriff");
});

test("Ausgetretener Mitarbeiter kann sich nicht anmelden", async ({ page }) => {
  await login(page, accounts.exited.email, accounts.exited.password);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Dieser Zugang ist deaktiviert");
  await expectOnPath(page, "/login");
});
