import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  DESKTOP,
  NARROW_PHONE,
  PHONE,
  expectNoHorizontalScroll,
  setCatalogMode,
  stubPublicApi,
} from "./support/fixtures";

/** Tab jusqu'à ce que la cible ait le focus (ordre de tabulation réel). */
async function tabTo(page: Page, target: Locator, max = 80): Promise<void> {
  for (let index = 0; index < max; index += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
  }
  throw new Error("La cible n'a pas été atteinte au clavier.");
}

/**
 * Fiche d'objet des annonces marchand : survol sur pointeur, feuille en bas
 * sur téléphone/tactile, clavier, états du catalogue.
 */
test.describe("fiche d'objet du marchand", () => {
  test.use({ viewport: DESKTOP });

  test.beforeEach(async ({ page }) => {
    await stubPublicApi(page);
    await page.goto("/exchange?tab=merchant");
  });

  test("le survol ouvre la bonne fiche, la garde pour la lire et la ferme à la sortie", async ({
    page,
  }) => {
    const card = page.getByRole("dialog", { name: "Copper ore" });

    await page
      .getByRole("button", { name: "Détails de Copper ore (copper_ore)" })
      .hover();
    await expect(card).toBeVisible();
    await expect(card.getByText("Minerai de cuivre brut.")).toBeVisible();

    // Entrer dans la fiche ne la ferme pas.
    await card.hover();
    await expect(card).toBeVisible();

    // Sortir des deux la ferme.
    await page.getByRole("heading", { name: "Marchand", exact: true }).hover();
    await expect(card).toBeHidden();

    // Passer d'une annonce à l'autre remplace la fiche, sans empiler.
    await page
      .getByRole("button", { name: "Détails de Copper helmet (copper_helmet)" })
      .hover();
    await expect(page.getByRole("dialog", { name: "Copper helmet" })).toBeVisible();
    await expect(card).toBeHidden();
  });

  test("un clic souris n'épingle pas la fiche (survol uniquement)", async ({
    page,
  }) => {
    const trigger = page.getByRole("button", {
      name: "Détails de Copper ore (copper_ore)",
    });
    await trigger.click();
    await expect(page.getByRole("dialog", { name: "Copper ore" })).toBeVisible();

    await page.getByRole("heading", { name: "Marchand", exact: true }).hover();
    await expect(page.getByRole("dialog", { name: "Copper ore" })).toBeHidden();
  });

  test("aucune commande marchande n'est émise en ouvrant les fiches", async ({
    page,
  }) => {
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });

    for (const code of ["Copper ore (copper_ore)", "Iron ore (iron_ore)"]) {
      await page.getByRole("button", { name: `Détails de ${code}` }).hover();
    }
    await page.getByRole("heading", { name: "Marchand", exact: true }).hover();

    expect(posts).toEqual([]);
  });

  test.describe("détails du catalogue", () => {
    test.afterEach(async ({ request }) => {
      await setCatalogMode(request, "ok");
    });

    test("la fiche montre effets, conditions et fabrication", async ({
      page,
    }) => {
      await page
        .getByRole("button", {
          name: "Détails de Copper helmet (copper_helmet)",
        })
        .hover();
      const card = page.getByRole("dialog", { name: "Copper helmet" });

      await expect(card.getByText("Niveau 5", { exact: true })).toBeVisible();
      await expect(card.getByText("armor · helmet")).toBeVisible();
      await expect(card.getByText("Un casque de cuivre simple.")).toBeVisible();
      await expect(card.getByText("Attack")).toBeVisible();
      await expect(card.getByText("earth_resistance")).toBeVisible();
      await expect(card.getByText("≥ 5")).toBeVisible();

      await card.getByText("Fabrication").click();
      await expect(card.getByText("gearcrafting")).toBeVisible();
      await expect(card.getByText("copper_ore × 6")).toBeVisible();
    });

    test("un matériau sans effet l'affiche explicitement", async ({ page }) => {
      await page
        .getByRole("button", { name: "Détails de Iron ore (iron_ore)" })
        .hover();
      const card = page.getByRole("dialog", { name: "Iron ore" });

      await expect(card.getByText("Aucun effet")).toBeVisible();
      await expect(card.getByText("Aucune condition")).toBeVisible();
      await expect(card.getByText("Fabrication")).toBeHidden();
    });

    test("un code inconnu reste honnête et n'empêche pas d'acheter", async ({
      page,
    }) => {
      await page
        .getByRole("button", { name: "Détails de mystery_relic" })
        .hover();
      const card = page.getByRole("dialog");

      await expect(card.getByText("mystery_relic", { exact: true })).toBeVisible();
      await expect(card.getByText("Détails indisponibles", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Acheter" }).first(),
      ).toBeEnabled();
    });

    test("un catalogue en panne n'empêche pas d'acheter", async ({
      page,
      request,
    }) => {
      await setCatalogMode(request, "error");
      await page.reload();

      await page
        .getByRole("button", { name: /Détails de .*copper_ore/ })
        .hover();
      const card = page.getByRole("dialog");

      await expect(card.getByText("Détails indisponibles", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Acheter" }).first(),
      ).toBeEnabled();
    });
  });

  test.describe("clavier et accessibilité", () => {
    test("Tab ouvre la fiche, Échap la ferme et rend le focus", async ({
      page,
    }) => {
      const trigger = page.getByRole("button", {
        name: "Détails de Copper ore (copper_ore)",
      });
      await tabTo(page, trigger);

      const card = page.getByRole("dialog", { name: "Copper ore" });
      await expect(card).toBeVisible();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(trigger).toHaveAttribute("aria-describedby", /.+/);

      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    test("une fiche ouverte au clavier survit à la sortie du pointeur", async ({
      page,
    }) => {
      const trigger = page.getByRole("button", {
        name: "Détails de Copper ore (copper_ore)",
      });
      await tabTo(page, trigger);
      const card = page.getByRole("dialog", { name: "Copper ore" });
      await expect(card).toBeVisible();

      await page
        .getByRole("heading", { name: "Marchand", exact: true })
        .hover();
      await expect(card).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
    });

    test("aucune violation accessible sérieuse avec le popover ouvert", async ({
      page,
    }) => {
      await page
        .getByRole("button", {
          name: "Détails de Copper helmet (copper_helmet)",
        })
        .hover();
      await expect(page.getByRole("dialog", { name: "Copper helmet" })).toBeVisible();

      const results = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .analyze();
      const serious = results.violations.filter(
        (violation) =>
          violation.impact === "critical" || violation.impact === "serious",
      );
      expect(serious).toEqual([]);
    });

    test.describe("téléphone", () => {
      test.use({ viewport: PHONE });

      test("la feuille piège le focus et se ferme à Échap", async ({ page }) => {
        const trigger = page.getByRole("button", {
          name: /Détails de .*copper_ore/,
        });
        await trigger.click();
        const sheet = page.getByRole("dialog", { name: "Copper ore" });
        await expect(sheet).toBeVisible();

        for (let index = 0; index < 8; index += 1) {
          await page.keyboard.press("Tab");
          expect(
            await sheet.evaluate((element) =>
              element.contains(document.activeElement),
            ),
          ).toBe(true);
        }

        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
        await expect(trigger).toBeFocused();
      });

      test("aucune violation accessible sérieuse avec la feuille ouverte", async ({
        page,
      }) => {
        await page
          .getByRole("button", { name: /Détails de .*copper_ore/ })
          .click();
        await expect(
          page.getByRole("dialog", { name: "Copper ore" }),
        ).toBeVisible();

        const results = await new AxeBuilder({ page })
          .include("dialog")
          .analyze();
        const serious = results.violations.filter(
          (violation) =>
            violation.impact === "critical" || violation.impact === "serious",
        );
        expect(serious).toEqual([]);
      });

      test("aucun débordement horizontal à 320 px, feuille ouverte", async ({
        page,
      }) => {
        await page.setViewportSize(NARROW_PHONE);
        await page
          .getByRole("button", { name: /Détails de .*copper_ore/ })
          .click();
        await expect(
          page.getByRole("dialog", { name: "Copper ore" }),
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    });

    test.describe("mouvement réduit", () => {
      test.use({ reducedMotion: "reduce" });

      test("la fiche s'ouvre sans animation", async ({ page }) => {
        await page
          .getByRole("button", { name: "Détails de Copper ore (copper_ore)" })
          .hover();
        const card = page.getByRole("dialog", { name: "Copper ore" });
        await expect(card).toBeVisible();
        expect(
          await card.evaluate(
            (element) => getComputedStyle(element).transitionDuration,
          ),
        ).toBe("0s");
      });
    });
  });

  test.describe("téléphone", () => {
    test.use({ viewport: PHONE });

    test("le tap ouvre la feuille, le bouton et le fond la ferment", async ({
      page,
    }) => {
      const trigger = page.getByRole("button", {
        name: "Détails de Copper ore (copper_ore)",
      });

      await trigger.click();
      const sheet = page.getByRole("dialog", { name: "Copper ore" });
      await expect(sheet).toBeVisible();

      await sheet.getByRole("button", { name: "Fermer" }).click();
      await expect(sheet).toBeHidden();

      await trigger.click();
      await expect(sheet).toBeVisible();
      await page.mouse.click(10, 10);
      await expect(sheet).toBeHidden();
    });
  });
});
