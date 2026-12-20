import { expect, type Page } from "@playwright/test";

// Lokale Testkonten aus supabase/seed.sql
export const accounts = {
  platform: { email: "plattform@storeforce.test", password: "Plattform-Demo-2026" },
  companyAdmin: { email: "admin@muster-retail.test", password: "Admin-Demo-2026" },
  reset: { email: "reset@muster-retail.test" },
  salesManager: { email: "verkaufsleiter@muster-retail.test", password: "Verkauf-Demo-2026" },
  regionalManager: { email: "region-ost@muster-retail.test", password: "Region-Demo-2026" },
  shopManager: { email: "shopleiter@muster-retail.test", password: "Shop-Demo-2026" },
  shopEmployee: { email: "mitarbeiter@muster-retail.test", password: "Team-Demo-2026" },
  exited: { email: "ausgetreten@muster-retail.test", password: "Weg-Demo-2026" },
};

// Feste Knoten aus seed.sql
export const nodes = {
  regionOst: "00000000-0000-4000-c000-000000000001",
  regionWest: "00000000-0000-4000-c000-000000000003",
  teamZuerich: "00000000-0000-4000-c000-000000000011",
  zhAltstetten: "00000000-0000-4000-d000-000000000003",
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

export async function signOutVia(page: Page) {
  await page.getByRole("button", { name: "Konto", exact: true }).click();
  await page.getByRole("menuitem", { name: "Abmelden" }).click();
  await expectOnPath(page, "/login");
}

/** Auf einer der rollenabhängigen Startseiten angekommen */
export async function expectSignedInHome(page: Page) {
  await expect(page).toHaveURL((url) => ["/dashboard", "/planung", "/meine-schichten"].includes(url.pathname));
}

export const mailpit = "http://127.0.0.1:54324/api/v1";

/** Ersten Link aus der neuesten E-Mail an diese Adresse im lokalen Testpostfach (Mailpit) */
export async function mailLink(request: import("@playwright/test").APIRequestContext, to: string) {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const list = await (await request.get(`${mailpit}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
        const id = list.messages?.[0]?.ID;
        if (!id) return undefined;
        const message = await (await request.get(`${mailpit}/message/${id}`)).json();
        link = String(message.HTML ?? message.Text).match(/href="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
        return link;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();
  return link!;
}
