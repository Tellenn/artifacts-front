import { expect, test } from "@playwright/test";
import { PHONE } from "./support/fixtures";

test.describe("tâches sous Personnages", () => {
  test.use({ viewport: PHONE, reducedMotion: "reduce" });

  test("la section est empilée sous l'équipage et le raccourci y mène", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByTestId("crew-grid")).toBeVisible();
    await expect(page.locator("#taches")).toBeVisible();

    const tasksAfterCrew = await page.evaluate(() => {
      const crew = document.querySelector('[data-testid="crew-grid"]');
      const tasks = document.querySelector("#taches");
      if (!crew || !tasks) return false;
      return Boolean(
        crew.compareDocumentPosition(tasks) & Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
    expect(tasksAfterCrew).toBe(true);

    await page.getByRole("link", { name: /Tâches/ }).click();
    await expect(page).toHaveURL(/#taches$/);
    await expect(page.locator("#taches")).toBeInViewport();
  });

  test("l'ancienne adresse redirige et focalise la section", async ({ page }) => {
    await page.goto("/tasks");

    await expect(page).toHaveURL(/\/\?section=taches$/);
    await expect(page.locator("#tasks-heading")).toBeFocused();
  });
});
