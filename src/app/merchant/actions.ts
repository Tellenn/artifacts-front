"use server";

import { revalidatePath } from "next/cache";
import { runCommand } from "@/lib/commands";

// Server Action : le POST part du serveur Next vers le backend (même origine
// côté navigateur ⇒ pas de CORS). Le backend confie une mission manuelle à
// l'équipage (`POST /commands/merchant-buy`) et renvoie un ManualTaskReport.

export interface MerchantActionResult {
  ok: boolean;
  message: string;
}

export async function submitMerchantBuy(
  npc: string,
  code: string,
  quantity: number,
): Promise<MerchantActionResult> {
  const outcome = await runCommand("/commands/merchant-buy", {
    npc,
    code,
    quantity,
  });

  if (outcome.ok) {
    // Purge le cache du catalogue (60 s) pour que le solde de devise et les
    // quantités achetables se rafraîchissent dès le router.refresh() client.
    revalidatePath("/merchant");
  }

  return { ok: outcome.ok, message: outcome.message };
}

/** Met en file une vente d'items à un marchand fixe (`POST /commands/merchant-sell`). */
export async function submitMerchantSell(
  npc: string,
  code: string,
  quantity: number,
): Promise<MerchantActionResult> {
  const outcome = await runCommand("/commands/merchant-sell", {
    npc,
    code,
    quantity,
  });

  if (outcome.ok) {
    revalidatePath("/merchant");
  }

  return { ok: outcome.ok, message: outcome.message };
}
