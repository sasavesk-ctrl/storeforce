import { expect, type Page } from "@playwright/test";

// Lokale Testkonten aus supabase/seed.sql
export const accounts = {
  platform: { email: "plattform@storeforce.test", password: "Plattform-Demo-2026" },
  companyAdmin: { email: "admin@muster-retail.test", password: "Admin-Demo-2026" },
  reset: { email: "reset@muster-retail.test" },
};

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.waitForLoadState("networkidle"); // erst nach dem Laden der Seite tippen (Hydration)
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

export async function expectOnPath(page: Page, path: string) {
  await expect(page).toHaveURL((url) => url.pathname === path);
}
