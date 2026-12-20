import { expect, test } from "@playwright/test";
import { accounts, expectOnPath, login } from "./helpers";

test("Handy: Tab-Leiste unten statt Seitenleiste, „Mehr“ öffnet die übrigen Module", async ({ page }) => {
  await login(page, accounts.companyAdmin.email, accounts.companyAdmin.password);
  await expectOnPath(page, "/dashboard");

  const tabs = page.getByRole("navigation", { name: "Hauptnavigation" }).filter({ has: page.getByRole("button", { name: "Mehr" }) });
  await expect(tabs).toBeVisible();
  await expect(page.locator("aside:visible")).toHaveCount(0);

  await tabs.getByRole("button", { name: "Mehr" }).click();
  await page.getByRole("link", { name: "Verkaufsstandorte" }).click();
  await expectOnPath(page, "/standorte");
  await expect(page.getByRole("heading", { name: "Verkaufsstandorte" })).toBeVisible();
});

test("Handy: Wochenplan als Tagesliste, eine Schicht lässt sich anlegen und ändern", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await login(page, accounts.shopManager.email, accounts.shopManager.password);
  await expectOnPath(page, "/planung");
  await page.goto("/planung?filiale=00000000-0000-4000-d000-000000000001&woche=2027-W06");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("week-plan")).toBeHidden();
  const monday = page.getByTestId("week-list").locator('section[data-day="2027-02-08"]');
  await expect(monday).toContainText("Keine Schichten");

  await monday.getByRole("button", { name: "Schicht hinzufügen" }).click();
  let dialog = page.getByTestId("shift-dialog");
  await dialog.getByLabel("Vorlage").selectOption({ label: "Spät (13:00–19:30)" });
  await dialog.getByRole("button", { name: "Schicht speichern" }).click();
  await expect(dialog).toBeHidden();
  const card = monday.getByTestId("shift-card");
  await expect(card).toContainText("13:00–19:30");

  await card.click();
  dialog = page.getByTestId("shift-dialog");
  await dialog.getByLabel("Ende").fill("19:00");
  await dialog.getByRole("button", { name: "Schicht speichern" }).click();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("13:00–19:00");

  await card.click();
  await page.getByTestId("shift-dialog").getByRole("button", { name: "Schicht löschen" }).click();
  await expect(monday).toContainText("Keine Schichten");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
