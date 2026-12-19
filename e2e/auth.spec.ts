import { expect, test } from "@playwright/test";
import { accounts, expectOnPath, expectSignedInHome, login } from "./helpers";

test("ohne Anmeldung führt jede Seite zur Anmeldung", async ({ page }) => {
  await page.goto("/planung");
  await expectOnPath(page, "/login");
  expect(new URL(page.url()).searchParams.get("weiter")).toBe("/planung");
});

test("falsches Passwort wird abgelehnt", async ({ page }) => {
  await login(page, accounts.companyAdmin.email, "falsches-passwort");
  await expect(page.getByRole("alert").filter({ hasText: "E-Mail oder Passwort ist falsch." })).toBeVisible();
  await expectOnPath(page, "/login");
});

test("Company Admin: Anmelden, App-Rahmen, kein Plattformbereich, Abmelden", async ({ page }) => {
  await login(page, accounts.companyAdmin.email, accounts.companyAdmin.password);
  await expectOnPath(page, "/dashboard");

  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  for (const label of ["Dashboard", "Einsatzplanung", "Meine Schichten", "Mitarbeiter", "Verkaufsstandorte", "Organisation", "Administration"]) {
    await expect(nav.getByRole("link", { name: label })).toBeVisible();
  }
  await expect(page.getByText(/ · ganzes Unternehmen$/)).toBeVisible();

  await nav.getByRole("link", { name: "Einsatzplanung" }).click();
  await expectOnPath(page, "/planung");
  await expect(page.getByRole("heading", { name: "Einsatzplanung" })).toBeVisible();
  await expect(page.getByText("Dieses Modul folgt in Etappe 5.")).toBeVisible();

  await page.goto("/plattform");
  await expectOnPath(page, "/kein-zugriff");

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Konto" }).click();
  await page.getByRole("menuitem", { name: "Abmelden" }).click();
  await expectOnPath(page, "/login");
  await expect(page.getByText("Du bist abgemeldet.")).toBeVisible();
});

test("Platform Admin landet im Plattformbereich und sieht die Mandanten-App nicht", async ({ page }) => {
  await login(page, accounts.platform.email, accounts.platform.password);
  await expectOnPath(page, "/plattform");
  await expect(page.getByRole("heading", { name: "Mandanten" })).toBeVisible();

  await page.goto("/planung");
  await expectOnPath(page, "/plattform");
});

test("Passwort vergessen: E-Mail kommt an, neues Passwort funktioniert", async ({ page, request }) => {
  const mailpit = "http://127.0.0.1:54324/api/v1";
  await request.delete(`${mailpit}/messages`);

  await page.goto("/passwort-vergessen");
  await page.getByLabel("E-Mail").fill(accounts.reset.email);
  await page.getByRole("button", { name: "Link senden" }).click();
  await expect(page.getByRole("status")).toContainText("haben wir dir einen Link geschickt");

  // E-Mail im lokalen Testpostfach abholen
  let link: string | undefined;
  await expect
    .poll(async () => {
      const list = await (await request.get(`${mailpit}/search?query=${encodeURIComponent(`to:${accounts.reset.email}`)}`)).json();
      const id = list.messages?.[0]?.ID;
      if (!id) return undefined;
      const message = await (await request.get(`${mailpit}/message/${id}`)).json();
      link = String(message.HTML ?? message.Text).match(/href="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
      return link;
    }, { timeout: 15_000 })
    .toBeTruthy();

  await page.goto(link!);
  await expectOnPath(page, "/passwort-setzen");

  const newPassword = `Neu-${Date.now()}-pw`;
  await page.getByLabel("Neues Passwort").fill(newPassword);
  await page.getByLabel("Passwort wiederholen").fill(newPassword);
  await page.getByRole("button", { name: "Passwort speichern" }).click();
  // Startseite je nach Rolle (Block 5); Hauptsache angemeldet und nicht mehr beim Passwort
  await expectSignedInHome(page);

  await page.getByRole("button", { name: "Konto" }).click();
  await page.getByRole("menuitem", { name: "Abmelden" }).click();
  await login(page, accounts.reset.email, newPassword);
  await expectSignedInHome(page);
});
