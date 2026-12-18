import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  DESKTOP,
  NARROW_PHONE,
  PHONE,
  expectNoHorizontalScroll,
} from "./support/fixtures";

function seriousViolations(
  violations: { impact?: string | null; id: string }[],
): { id: string }[] {
  return violations.filter(
    (violation) =>
      violation.impact === "critical" || violation.impact === "serious",
  );
}

test.describe("navigation mobile", () => {
  test.use({ viewport: PHONE });

  test("la barre tient en cinq contrôles sans défilement horizontal", async ({
    page,
  }) => {
    await page.goto("/settings");

    const nav = page.getByRole("navigation", { name: "Navigation mobile" });
    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect(nav.getByRole("button", { name: "Plus" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("la feuille Plus mène aux destinations secondaires", async ({ page }) => {
    await page.goto("/settings");

    await page.getByRole("button", { name: "Plus" }).click();
    const sheet = page.getByRole("dialog", { name: "Toutes les destinations" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Ops" })).toBeVisible();

    await sheet.getByRole("link", { name: "Simulation" }).click();
    await expect(page).toHaveURL(/\/simulation$/);
    await expect(sheet).toBeHidden();
  });

  test("320px : aucun débordement", async ({ page }) => {
    await page.setViewportSize(NARROW_PHONE);
    await page.goto("/settings");
    await expectNoHorizontalScroll(page);
  });

  test("aucune violation accessible sérieuse dans la navigation", async ({
    page,
  }) => {
    await page.goto("/settings");
    const results = await new AxeBuilder({ page }).include("nav").analyze();
    expect(seriousViolations(results.violations)).toEqual([]);
  });
});

test.describe("navigation desktop", () => {
  test.use({ viewport: DESKTOP });

  test("cinq entrées et un groupe Outils", async ({ page }) => {
    await page.goto("/settings");

    const nav = page.getByTestId("desktop-nav");
    await expect(nav.getByRole("link")).toHaveCount(4);

    const tools = nav.getByRole("button", { name: /Outils/ });
    await expect(tools).toHaveAttribute("aria-expanded", "false");
    await expect(tools).toHaveAttribute("aria-current", "true");

    await tools.click();
    await expect(tools).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("link", { name: "Ordres" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(tools).toHaveAttribute("aria-expanded", "false");
    await expect(tools).toBeFocused();
  });

  test("l'entrée active suit les adresses imbriquées", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    await expect(nav.getByRole("link", { name: /Personnages/ })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.goto("/exchange");
    await expect(nav.getByRole("link", { name: /Échanges/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
