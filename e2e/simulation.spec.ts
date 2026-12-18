import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const MOCK_BACKEND = "http://127.0.0.1:8899";

/** Pilote la forme de la réponse `POST /simulation/local` du faux backend. */
async function setSimulationMode(mode: "ok" | "legacy") {
  const response = await fetch(`${MOCK_BACKEND}/__control`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ simulation: mode }),
  });
  expect(response.status).toBe(204);
}

async function runSimulation(page: Page) {
  await page.goto("/simulation");
  await page.getByPlaceholder("chicken").fill("chicken");
  await page.getByRole("button", { name: "Simuler" }).click();
}

test.describe("simulation", () => {
  test.afterEach(async () => {
    await setSimulationMode("ok");
  });

  test("un run affiche les métriques et le stuff simulé", async ({ page }) => {
    await runSimulation(page);

    await expect(page.getByText("Renoir vs Chicken")).toBeVisible();
    await expect(page.getByText("60.0%")).toBeVisible();
    await expect(page.getByText("Stuff simulé")).toBeVisible();
    await expect(page.getByText("Wooden Stick")).toBeVisible();
  });

  test("une réponse sans loadout (backend plus ancien) ne fait pas tomber la page", async ({
    page,
  }) => {
    await setSimulationMode("legacy");

    await runSimulation(page);

    // Le résultat reste lisible, avec un message explicite au lieu de la page
    // d'erreur « This page couldn’t load ».
    await expect(page.getByText("Renoir vs Chicken")).toBeVisible();
    await expect(page.getByText(/Stuff simulé indisponible/)).toBeVisible();
    await expect(page.getByText(/couldn.t load/)).toHaveCount(0);
  });
});
