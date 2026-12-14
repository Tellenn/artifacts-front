"use server";

import { runCommand } from "@/lib/commands";
import { GeAction } from "@/types/manual-task";

// Server Actions : le POST part du serveur Next vers le backend (même origine
// côté navigateur), ce qui évite tout souci CORS. Toutes les actions passent
// par `POST /commands/grand-exchange` ({action, ...}) et renvoient un
// ManualTaskReport : la voie manuelle exécute l'ordre via Aerith.

export interface GeActionResult {
  ok: boolean;
  message: string;
}

interface GeCommandBody {
  action: GeAction;
  orderId?: string;
  code?: string;
  quantity?: number;
  price?: number;
}

async function postGe(body: GeCommandBody): Promise<GeActionResult> {
  const outcome = await runCommand("/commands/grand-exchange", body);
  return { ok: outcome.ok, message: outcome.message };
}

/** Place un ordre d'achat au prix unitaire donné (CREATE_BUY). */
export async function submitBuy(
  code: string,
  quantity: number,
  maxUnitPrice: number,
): Promise<GeActionResult> {
  return postGe({ action: "CREATE_BUY", code, quantity, price: maxUnitPrice });
}

/** Place un ordre de vente depuis le stock de la banque (CREATE_SELL). */
export async function submitSell(
  code: string,
  quantity: number,
  unitPrice: number,
): Promise<GeActionResult> {
  return postGe({ action: "CREATE_SELL", code, quantity, price: unitPrice });
}

/** Annule un ordre existant (CANCEL). */
export async function submitCancel(orderId: string): Promise<GeActionResult> {
  return postGe({ action: "CANCEL", orderId });
}

/** Prend une vente existante, au prix de l'ordre (BUY). */
export async function submitTakeOrder(
  orderId: string,
  quantity: number,
): Promise<GeActionResult> {
  return postGe({ action: "BUY", orderId, quantity });
}

/** Vend à une demande d'achat existante, au prix de l'ordre (FILL). */
export async function submitFillOrder(
  orderId: string,
  quantity: number,
): Promise<GeActionResult> {
  return postGe({ action: "FILL", orderId, quantity });
}
