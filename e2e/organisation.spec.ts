import { expect, test, type Page } from "@playwright/test";
import { accounts, expectOnPath, login, nodes, signOutVia } from "./helpers";

/*
 * Etappe 2: Organisation & Rechte. Die Tests räumen hinter sich auf (Rollen, Bezeichnungen),
 * damit sie ohne Zurücksetzen der Datenbank wiederholbar sind.
 */

async function openNode(page: Page, id: string) {
  await page.goto(`/organisation?knoten=${id}`);
  await page.waitForLoadState("networkidle");
}

const details = (page: Page) => page.locator("main");

test("Verkaufsleiter legt Einheit und Standort an und verschiebt den Standort", async ({ page }) => {
  const stamp = Date.now().toString().slice(-6);
  const unit = `Team Test ${stamp}`;
  const location = `Teststandort ${stamp}`;

  await login(page, accounts.salesManager.email, accounts.salesManager.password);
  await expectOnPath(page, "/dashboard");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(nav.getByRole("link", { name: "Organisation" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Administration" })).toHaveCount(0);

  // Einheit unter Region West
  await openNode(page, nodes.regionWest);
  await page.getByRole("button", { name: "Neue Einheit" }).click();
  const unitDialog = page.getByRole("dialog");
  await unitDialog.getByLabel("Name der Einheit").fill(unit);
  await unitDialog.getByLabel("Ebenentyp").selectOption({ label: "Team" });
  await unitDialog.getByRole("button", { name: "Anlegen" }).click();
  await expect(unitDialog).toBeHidden();
  await expect(details(page).getByRole("link", { name: new RegExp(unit) }).first()).toBeVisible();

  // Standort in der neuen Einheit
  await details(page).getByRole("link", { name: new RegExp(unit) }).last().click();
  await expect(page.getByTestId("node-title")).toHaveText(unit);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Neuer Standort" }).click();
  const locDialog = page.getByRole("dialog");
  await locDialog.getByLabel("Name des Standorts").fill(location);
  await locDialog.getByLabel("Kürzel").fill(`T-${stamp}`);
  await locDialog.getByLabel("Kanton").selectOption({ label: "Zürich" });
  await locDialog.getByRole("button", { name: "Anlegen" }).click();
  await expect(locDialog).toBeHidden();

  // Deaktivieren der Einheit ist blockiert, solange der Standort aktiv ist
  await expect(page.getByRole("button", { name: "Deaktivieren" })).toBeDisabled();
  await expect(page.getByTestId("deactivate-blocked")).toContainText(location);

  // Einheit verschieben: Vorschau zeigt die Folgen
  await page.getByRole("button", { name: "Verschieben" }).click();
  const moveDialog = page.getByRole("dialog");
  await expect(moveDialog.getByText(/1 Standort/)).toBeVisible();
  await moveDialog.getByLabel("Verschieben nach").selectOption({ label: "Muster Retail AG › Region Mitte" });
  await moveDialog.getByRole("button", { name: "Verschieben" }).click();
  await expect(moveDialog).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Pfad" })).toContainText("Region Mitte");

  // Aufräumen: Standort und Einheit deaktivieren
  await details(page).getByRole("link", { name: new RegExp(location) }).last().click();
  await expect(page.getByTestId("node-title")).toHaveText(location);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Deaktivieren" }).click();
  await expect(page.getByText("Inaktiv", { exact: true }).first()).toBeVisible();
  await page.getByRole("navigation", { name: "Pfad" }).getByRole("link", { name: unit }).click();
  await expect(page.getByTestId("node-title")).toHaveText(unit);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Deaktivieren" }).click();
  await expect(page.getByRole("button", { name: "Reaktivieren" })).toBeVisible();
});

test("Regionalleiter liest seinen Ast und vergibt die Rolle Shopleiter", async ({ page }) => {
  await login(page, accounts.regionalManager.email, accounts.regionalManager.password);
  await expectOnPath(page, "/dashboard");
  await expect(page.getByTestId("scope")).toHaveText("Region Ost");

  await page.goto("/organisation");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("node-title")).toHaveText("Region Ost");
  await expect(page.getByRole("tree").getByText("Region Mitte")).toHaveCount(0);
  for (const name of ["Neue Einheit", "Neuer Standort", "Bearbeiten", "Verschieben", "Deaktivieren"]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }

  await openNode(page, nodes.zhAltstetten);
  const panel = page.getByTestId("assignees");
  await expect(panel.getByText("Rolf Region", { exact: true })).toBeVisible(); // von oben zuständig
  const role = panel.getByLabel("Rolle");
  // Shop-Mitarbeiter kommt nur automatisch aus der Verankerung (E66)
  await expect(role.locator("option")).toHaveText(["Shopleiter"]); // einzige Wahl ist vorausgewählt
  await panel.getByLabel("Person").selectOption({ label: "Nico Neu · neu@muster-retail.test" });
  await role.selectOption({ label: "Shopleiter" });
  await panel.getByRole("button", { name: "Vergeben" }).click();
  await expect(panel.getByRole("button", { name: "Rolle von Nico Neu entziehen" })).toBeVisible();

  // Aufräumen
  await panel.getByRole("button", { name: "Rolle von Nico Neu entziehen" }).click();
  await expect(panel.getByRole("button", { name: "Rolle von Nico Neu entziehen" })).toHaveCount(0);
});

test("Shopleiter wechselt den Bereich, die Wahl bleibt nach erneutem Login", async ({ page }) => {
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(nav.getByRole("link", { name: "Administration" })).toHaveCount(0);

  const scope = page.getByTestId("scope");
  const target = (await scope.textContent())?.includes("Bahnhofstrasse") ? "Zürich Oerlikon" : "Zürich Bahnhofstrasse";
  await scope.click();
  await page.getByRole("menuitem", { name: target }).click();
  await expect(scope).toHaveText(target);

  await page.goto("/organisation");
  await expect(page.getByTestId("node-title")).toHaveText(target);
  await expect(page.getByTestId("assignees")).toHaveCount(0);

  await signOutVia(page);
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await expect(page.getByTestId("scope")).toHaveText(target);
});

test("Company Admin benennt Shopleiter in Filialleiter um", async ({ page }) => {
  await login(page, accounts.companyAdmin.email, accounts.companyAdmin.password);
  await expectOnPath(page, "/dashboard");
  await page.goto("/administration");
  await page.waitForLoadState("networkidle");
  const field = page.getByLabel("Shopleiter", { exact: true });
  await field.fill("Filialleiter");
  await field.press("Enter");
  await expect(page.getByText("Gespeichert.").first()).toBeVisible();

  await openNode(page, "00000000-0000-4000-d000-000000000001");
  await expect(page.getByTestId("assignees").getByText("Filialleiter").first()).toBeVisible();

  // Aufräumen: wieder Standardbezeichnung
  await page.goto("/administration");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Shopleiter", { exact: true }).fill("");
  await page.getByLabel("Shopleiter", { exact: true }).press("Enter");
  await expect(page.getByText("Gespeichert.").first()).toBeVisible();
});

test("Shop-Mitarbeiterin sieht weder Organisation noch Administration", async ({ page }) => {
  await login(page, accounts.shopEmployee.email, accounts.shopEmployee.password);
  await expectOnPath(page, "/meine-schichten");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(nav.getByRole("link", { name: "Meine Schichten" })).toBeVisible();
  for (const label of ["Organisation", "Administration", "Einsatzplanung", "Dashboard"]) {
    await expect(nav.getByRole("link", { name: label })).toHaveCount(0);
  }
  await page.goto("/organisation");
  await expectOnPath(page, "/kein-zugriff");
});
