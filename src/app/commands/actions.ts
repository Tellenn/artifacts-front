"use server";

import { revalidatePath } from "next/cache";
import { API_BASE } from "@/lib/backend";
import { cancelCommand, CommandOutcome, runCommand } from "@/lib/commands";
import { SimulationRequest, SimulationView } from "@/types/simulation";

export type ManualOrderKind =
  | "gather"
  | "fight"
  | "group-up"
  | "grind"
  | "merchant-sell";

export interface ManualOrderForm {
  kind: ManualOrderKind;
  code?: string;
  monster?: string;
  npc?: string;
  quantity?: number;
  character?: string;
}

const ORDER_PATHS: Record<ManualOrderKind, string> = {
  gather: "/commands/gather",
  fight: "/commands/fight",
  "group-up": "/commands/group-up",
  grind: "/commands/grind",
  "merchant-sell": "/commands/merchant-sell",
};

/** Met un ordre manuel en file ; le rapport initial est renvoyé sans attendre. */
export async function submitManualOrder(
  form: ManualOrderForm,
): Promise<CommandOutcome> {
  const body: Record<string, unknown> = {};
  if (form.code) body.code = form.code;
  if (form.monster) body.monster = form.monster;
  if (form.npc) body.npc = form.npc;
  if (form.quantity != null) body.quantity = form.quantity;
  if (form.character) body.character = form.character;

  const outcome = await runCommand(ORDER_PATHS[form.kind], body, 30, false);
  if (outcome.ok) revalidatePath("/commands");
  return outcome;
}

/** Annule un ordre encore en file. */
export async function cancelManualOrder(id: number): Promise<CommandOutcome> {
  const outcome = await cancelCommand(id);
  if (outcome.ok) revalidatePath("/commands");
  return outcome;
}

export interface SimulationOutcome {
  ok: boolean;
  message?: string;
  view?: SimulationView;
}

/** Lance une simulation Monte-Carlo locale (`POST /simulation/local`). */
export async function runSimulation(
  request: SimulationRequest,
): Promise<SimulationOutcome> {
  try {
    const response = await fetch(`${API_BASE}/simulation/local`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      cache: "no-store",
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        detail?: unknown;
        message?: unknown;
        error?: unknown;
      } | null;
      const detail = payload?.detail ?? payload?.message ?? payload?.error;
      return {
        ok: false,
        message:
          typeof detail === "string" ? detail : `Refusé (${response.status}).`,
      };
    }

    return { ok: true, view: await response.json() };
  } catch {
    return { ok: false, message: "Backend injoignable." };
  }
}
