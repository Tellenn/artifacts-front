import { APIRequestContext, Page, expect } from "@playwright/test";

export const PHONE = { width: 390, height: 844 } as const;
export const NARROW_PHONE = { width: 320, height: 568 } as const;
export const DESKTOP = { width: 1280, height: 800 } as const;

export const MOCK_CONTROL_URL = "http://127.0.0.1:8899/__control";

export type HistoryMode = "ok" | "empty" | "error";
export type CatalogMode = "ok" | "error";

/** Pilote l'état du catalogue d'items servi par le faux backend. */
export async function setCatalogMode(
  request: APIRequestContext,
  mode: CatalogMode,
): Promise<void> {
  const response = await request.post(MOCK_CONTROL_URL, {
    data: { catalog: mode },
  });
  expect(response.ok()).toBeTruthy();
}

/** Pilote l'état de l'historique servi par le faux backend. */
export async function setHistoryMode(
  request: APIRequestContext,
  mode: HistoryMode,
): Promise<void> {
  const response = await request.post(MOCK_CONTROL_URL, {
    data: { history: mode },
  });
  expect(response.ok()).toBeTruthy();
}

/** Neutralise les appels navigateur à l'API publique Artifacts. */
export async function stubPublicApi(page: Page): Promise<void> {
  await page.route("https://api.artifactsmmo.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [], pages: 1 }),
    }),
  );
}

/** Aucun débordement horizontal de la page à la largeur courante. */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.innerWidth);
}
