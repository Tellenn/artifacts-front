import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { DESKTOP, stubPublicApi } from "./support/fixtures";

test.describe("page Échanges", () => {
  test.use({ viewport: DESKTOP });

  test.beforeEach(async ({ page }) => {
    await stubPublicApi(page);
  });

  test("bascule, adresse et état préservé sans requête réseau", async ({
    page,
  }) => {
    await page.goto("/exchange");

    const geTab = page.getByRole("tab", { name: "Grand Exchange" });
    const merchantTab = page.getByRole("tab", { name: "Marchand" });
    await expect(geTab).toHaveAttribute("aria-selected", "true");

    // Attend le premier chargement du marché avant de compter les requêtes.
    const gePanel = page.getByRole("tabpanel", { name: "Grand Exchange" });
    await expect(gePanel.getByText("Aucun ordre actif.")).toBeVisible();

    const requests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (
        (url.includes("/report/") &&
          !url.includes("/report/stream") &&
          // Le catalogue d'items est chargé une fois par visite pour les
          // fiches d'objet : ce n'est pas un refetch dû à la bascule.
          !url.includes("/report/items")) ||
        url.includes("artifactsmmo.com")
      ) {
        requests.push(url);
      }
    });

    await merchantTab.click();
    await expect(page).toHaveURL(/\?tab=merchant$/);
    await expect(merchantTab).toHaveAttribute("aria-selected", "true");

    const search = page.getByRole("searchbox", {
      name: "Rechercher un item ou un marchand",
    });
    await search.fill("copper");

    await geTab.click();
    await expect(geTab).toHaveAttribute("aria-selected", "true");
    await merchantTab.click();

    await expect(search).toHaveValue("copper");
    expect(requests).toEqual([]);
  });

  test("un onglet absent ou inconnu retombe sur Grand Exchange", async ({
    page,
  }) => {
    await page.goto("/exchange?tab=inconnu");
    await expect(
      page.getByRole("tab", { name: "Grand Exchange" }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("les anciennes adresses redirigent vers le bon onglet", async ({
    page,
  }) => {
    await page.goto("/merchant");
    await expect(page).toHaveURL(/\/exchange\?tab=merchant$/);

    await page.goto("/grand-exchange");
    await expect(page).toHaveURL(/\/exchange\?tab=ge$/);
  });

  test("bascule au clavier", async ({ page }) => {
    await page.goto("/exchange");

    const geTab = page.getByRole("tab", { name: "Grand Exchange" });
    const merchantTab = page.getByRole("tab", { name: "Marchand" });
    await geTab.focus();

    await page.keyboard.press("ArrowRight");
    await expect(merchantTab).toHaveAttribute("aria-selected", "true");
    await expect(merchantTab).toBeFocused();

    await page.keyboard.press("Home");
    await expect(geTab).toHaveAttribute("aria-selected", "true");
    await expect(geTab).toBeFocused();
  });

  test("aucune violation accessible sérieuse sur la bascule", async ({
    page,
  }) => {
    await page.goto("/exchange");
    const results = await new AxeBuilder({ page })
      .include('[role="tablist"]')
      .analyze();
    const serious = results.violations.filter(
      (violation) =>
        violation.impact === "critical" || violation.impact === "serious",
    );
    expect(serious).toEqual([]);
  });
});
