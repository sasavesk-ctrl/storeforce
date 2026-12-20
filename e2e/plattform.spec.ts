import { expect, test, type Browser, type Page } from "@playwright/test";
import { accounts, expectOnPath, login } from "./helpers";

// 1×1-Pixel-PNG als Test-Logo
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function newPage(browser: Browser) {
  const context = await browser.newContext({ locale: "de-CH", timezoneId: "Europe/Zurich" });
  return context.newPage();
}

async function signOut(page: Page) {
  await page.goto("/abmelden");
  await expectOnPath(page, "/login");
}

test("Mandant anlegen, erster Login, Logo, Support-Freigabe, Sperren", async ({ browser }) => {
  test.setTimeout(120_000);
  const stamp = Date.now();
  const companyName = `Test Mode AG ${stamp}`;
  const adminEmail = `chef-${stamp}@testmode.test`;
  const adminPassword = `Eigenes-${stamp}`;

  const platform = await newPage(browser);
  const customer = await newPage(browser);

  // 1. Platform Admin legt das Unternehmen an
  await test.step("Unternehmen anlegen", async () => {
    await login(platform, accounts.platform.email, accounts.platform.password);
    await expectOnPath(platform, "/plattform");
    await platform.getByRole("button", { name: "Unternehmen anlegen" }).click();
    const dialog = platform.getByRole("dialog");
    await dialog.getByLabel("Firmenname").fill(companyName);
    await dialog.getByLabel("Vorname").fill("Clara");
    await dialog.getByLabel("Nachname").fill("Chef");
    await dialog.getByLabel("E-Mail").fill(adminEmail);
    await dialog.getByRole("button", { name: "Anlegen" }).click();
    await expect(platform.getByText("Unternehmen angelegt")).toBeVisible();
  });
  const tempPassword = (await platform.getByTestId("temp-password").innerText()).trim();
  expect(tempPassword).toMatch(/^[A-Za-z2-9-]{17}$/);
  await platform.getByRole("button", { name: "Zum Unternehmen" }).click();
  await expect(platform.getByRole("heading", { name: companyName })).toBeVisible();
  await expect(platform.getByText("Noch nie angemeldet", { exact: true })).toBeVisible();

  // 2. Erster Login: nur „eigenes Passwort festlegen“ erreichbar
  await test.step("Erster Login mit temporärem Passwort", async () => {
    await login(customer, adminEmail, tempPassword);
    await expectOnPath(customer, "/passwort-setzen");
    await customer.goto("/administration");
    await expectOnPath(customer, "/passwort-setzen");
    await customer.getByLabel("Neues Passwort").fill(adminPassword);
    await customer.getByLabel("Passwort wiederholen").fill(adminPassword);
    await customer.getByRole("button", { name: "Passwort speichern" }).click();
    await expectOnPath(customer, "/dashboard");
  });

  // 3. Logo hochladen
  await test.step("Logo hochladen", async () => {
    await customer.goto("/administration");
    await customer.waitForLoadState("networkidle"); // Seite muss interaktiv sein
    await customer.locator("#logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(customer.getByText("Logo gespeichert.")).toBeVisible();
    await customer.reload();
    await expect(customer.locator("aside").getByRole("img", { name: companyName })).toBeVisible();
  });

  // 4. Support-Freigabe: nur lesen, Widerruf beendet den Zugriff
  await test.step("Support-Freigabe", async () => {
    await customer.getByRole("button", { name: "Freigabe erteilen" }).click();
    await expect(customer.getByText(/^Freigabe aktiv bis/)).toBeVisible();

    await platform.reload();
    await platform.getByRole("button", { name: "Support-Zugriff starten" }).click();
    await expectOnPath(platform, "/dashboard");
    await expect(platform.getByRole("status").filter({ hasText: `Support-Zugriff auf ${companyName}` })).toBeVisible();
    await platform.goto("/administration");
    await expect(platform.getByText("Support-Zugriff: Du siehst die Einstellungen")).toBeVisible();
    await expect(platform.getByLabel("Firmenname")).toBeDisabled();
    await expect(platform.getByRole("button", { name: "Freigabe widerrufen" })).toHaveCount(0);

    await customer.reload();
    await customer.getByRole("button", { name: "Freigabe widerrufen" }).click();
    await expect(customer.getByRole("button", { name: "Freigabe erteilen" })).toBeVisible();
    await expect(customer.getByTestId("support-history")).toContainText("Freigabe widerrufen");

    await platform.goto("/dashboard");
    await expectOnPath(platform, "/plattform");
  });

  // 5. Sperren und freischalten
  await test.step("Sperren und freischalten", async () => {
    await platform.getByRole("link", { name: companyName }).click();
    await expect(platform.getByText("Letzte Anmeldung")).toBeVisible();
    await expect(platform.getByRole("button", { name: "Neues temporäres Passwort" })).toHaveCount(0);
    await platform.getByRole("button", { name: "Sperren" }).click();
    await platform.getByRole("button", { name: "Jetzt sperren" }).click();
    await expect(platform.getByText("Unternehmen gesperrt.")).toBeVisible();

    await customer.goto("/dashboard");
    await expectOnPath(customer, "/login");
    await login(customer, adminEmail, adminPassword);
    await expect(customer.getByRole("alert").filter({ hasText: "Dieser Zugang ist deaktiviert" })).toBeVisible();

    await platform.getByRole("button", { name: "Freischalten" }).click();
    await platform.getByRole("dialog").getByRole("button", { name: "Freischalten" }).click();
    await expect(platform.getByText("Unternehmen freigeschaltet.")).toBeVisible();
    await login(customer, adminEmail, adminPassword);
    await expectOnPath(customer, "/dashboard");
  });

  await signOut(platform);
  await signOut(customer);
});

test("Company Admin der Muster Retail AG kommt nicht in den Plattformbereich", async ({ page }) => {
  await login(page, accounts.companyAdmin.email, accounts.companyAdmin.password);
  await expectOnPath(page, "/dashboard");
  await page.goto("/plattform/mandanten/00000000-0000-4000-a000-000000000001");
  await expectOnPath(page, "/kein-zugriff");
});

test("Mandantenliste: jede Zeile öffnet ihren eigenen Mandanten, egal welche Spalte", async ({ page }) => {
  await login(page, accounts.platform.email, accounts.platform.password);
  await expectOnPath(page, "/plattform");
  const row = page.getByTestId("company-row").filter({ hasText: "Muster Retail AG" });
  // bewusst nicht der Name, sondern die Spalte „Aktive Benutzer“
  await row.locator("td").nth(2).click();
  await expectOnPath(page, "/plattform/mandanten/00000000-0000-4000-a000-000000000001");
  await expect(page.getByRole("heading", { name: /Muster Retail AG/ })).toBeVisible();
  await expect(page.getByText("Mandant", { exact: true })).toBeVisible();
});
