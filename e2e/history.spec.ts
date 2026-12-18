import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PHONE, setHistoryMode } from "./support/fixtures";

test.describe("modale Historique", () => {
  test.beforeEach(async ({ request }) => {
    await setHistoryMode(request, "ok");
  });

  test("aucune requête avant ouverture, fermeture au clavier avec focus rendu", async ({
    page,
  }) => {
    const historyRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/report/history")) {
        historyRequests.push(request.url());
      }
    });

    await page.goto("/");
    const trigger = page.getByRole("button", { name: /Historique/ });
    await expect(trigger).toBeVisible();
    expect(historyRequests).toEqual([]);

    await trigger.click();
    const dialog = page.getByRole("dialog", { name: /Historique/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Récolte de cuivre")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("l'ancienne adresse ouvre la modale puis la referme", async ({ page }) => {
    await page.goto("/history");

    await expect(page).toHaveURL(/\/\?history=1$/);
    const dialog = page.getByRole("dialog", { name: /Historique/ });
    await expect(dialog).toBeVisible();

    await page.getByRole("button", { name: "Fermer l'historique" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(dialog).toBeHidden();
  });

  test("état vide", async ({ page, request }) => {
    await setHistoryMode(request, "empty");
    await page.goto("/");
    await page.getByRole("button", { name: /Historique/ }).click();
    const dialog = page.getByRole("dialog", { name: /Historique/ });
    await expect(
      dialog.getByText("Aucune activité enregistrée pour l'instant."),
    ).toBeVisible();
  });

  test("état erreur puis nouvelle tentative", async ({ page, request }) => {
    await setHistoryMode(request, "error");
    await page.goto("/");
    await page.getByRole("button", { name: /Historique/ }).click();
    const dialog = page.getByRole("dialog", { name: /Historique/ });
    await expect(dialog.getByRole("alert")).toBeVisible();

    await setHistoryMode(request, "ok");
    await dialog.getByRole("button", { name: "Réessayer" }).click();
    await expect(dialog.getByText("Récolte de cuivre")).toBeVisible();
  });

  test("budgets d'ouverture et de fermeture tenus", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /Historique/ }),
    ).toBeVisible();

    // Mesuré dans la page : ouverture jusqu'au contenu affiché, fermeture
    // jusqu'à la disparition du dialogue.
    const openMs = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const dialog = document.querySelector("dialog");
          const trigger = document.querySelector<HTMLButtonElement>(
            '[data-testid="history-trigger"]',
          );
          if (!dialog || !trigger) {
            resolve(Number.POSITIVE_INFINITY);
            return;
          }
          const start = performance.now();
          const observer = new MutationObserver(() => {
            if (
              dialog.hasAttribute("open") &&
              (dialog.textContent ?? "").includes("Récolte de cuivre")
            ) {
              observer.disconnect();
              resolve(performance.now() - start);
            }
          });
          observer.observe(dialog, {
            attributes: true,
            childList: true,
            subtree: true,
          });
          trigger.click();
        }),
    );
    expect(openMs).toBeLessThan(1000);

    const closeMs = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const dialog = document.querySelector("dialog[open]");
          const close = dialog?.querySelector<HTMLButtonElement>(
            '[aria-label="Fermer l\'historique"]',
          );
          if (!dialog || !close) {
            resolve(Number.POSITIVE_INFINITY);
            return;
          }
          const start = performance.now();
          const observer = new MutationObserver(() => {
            if (!dialog.hasAttribute("open")) {
              observer.disconnect();
              resolve(performance.now() - start);
            }
          });
          observer.observe(dialog, {
            attributes: true,
            attributeFilter: ["open"],
          });
          close.click();
        }),
    );
    expect(closeMs).toBeLessThan(300);
  });

  test("aucune violation accessible sérieuse dans la modale", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Historique/ }).click();
    await expect(
      page.getByRole("dialog", { name: /Historique/ }),
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .include("dialog[open]")
      .analyze();
    const serious = results.violations.filter(
      (violation) =>
        violation.impact === "critical" || violation.impact === "serious",
    );
    expect(serious).toEqual([]);
  });
});

test.describe("modale Historique sur téléphone", () => {
  test.use({ viewport: PHONE });

  test("la feuille occupe tout l'écran", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Historique/ }).click();

    const dialog = page.getByRole("dialog", { name: /Historique/ });
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box?.width).toBe(PHONE.width);
    expect(box?.height).toBe(PHONE.height);
  });
});
