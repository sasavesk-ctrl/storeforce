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
