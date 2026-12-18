"use server";

import { revalidatePath } from "next/cache";
import { API_BASE } from "@/lib/backend";
import { cancelCommand, CommandOutcome, runCommand } from "@/lib/commands";
import { AdvisorQuery, AdvisorReport } from "@/types/advisor";
import { ManualTaskReport } from "@/types/manual-task";
import { GearPlan, SimulationRequest, SimulationView } from "@/types/simulation";

export type ManualOrderKind =
  | "gather"
  | "fight"
  | "group-up"
  | "grind"
  | "merchant-sell"
  | "craft";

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
  craft: "/commands/craft",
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

/** Relit l'état courant d'un ordre (la voie manuelle le met à jour entre deux passes). */
export async function refreshManualOrder(id: number): Promise<CommandOutcome> {
  try {
    const response = await fetch(`${API_BASE}/commands/manual/${id}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return { ok: false, message: `Ordre #${id} introuvable.`, taskId: id };
    }
    const report = (await response.json()) as ManualTaskReport;
    return {
      ok: report.state !== "FAILED" && report.state !== "CANCELLED",
      message: report.detail ?? `Ordre #${id} : ${report.state}.`,
      taskId: report.id,
      state: report.state,
    };
  } catch {
    return { ok: false, message: "Backend injoignable.", taskId: id };
  }
}

export interface SimulationOutcome {
  ok: boolean;
  message?: string;
  view?: SimulationView;
}

export interface GearPlanOutcome {
  ok: boolean;
  message?: string;
  plan?: GearPlan;
}

export interface AdvisorOutcome {
  ok: boolean;
  message?: string;
  report?: AdvisorReport;
}

type BackendResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** POST JSON au backend ; l'erreur du ProblemDetail est extraite comme avant. */
async function postJson<T>(path: string, body: unknown): Promise<BackendResult<T>> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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

    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, message: "Backend injoignable." };
  }
}

/** Lance une simulation Monte-Carlo locale (`POST /simulation/local`). */
export async function runSimulation(
  request: SimulationRequest,
): Promise<SimulationOutcome> {
  const result = await postJson<SimulationView>("/simulation/local", request);
  return result.ok
    ? { ok: true, view: result.data }
    : { ok: false, message: result.message };
}

/**
 * Le plan de stuff de la banque pour un personnage et un monstre
 * (`POST /simulation/gear-plan`) : par slot, le porté, les options équipables
 * classées, et le meilleur choix. Aucun score n'est calculé côté front.
 */
export async function loadGearPlan(
  character: string,
  monster: string,
): Promise<GearPlanOutcome> {
  const result = await postJson<GearPlan>("/simulation/gear-plan", {
    character,
    monster,
  });
  return result.ok
    ? { ok: true, plan: result.data }
    : { ok: false, message: result.message };
}

/** Demande à l'advisor craftable un stuff gagnant (`POST /advisor/crafts`). */
export async function runAdvisor(
  query: AdvisorQuery,
): Promise<AdvisorOutcome> {
  const result = await postJson<AdvisorReport>("/advisor/crafts", query);
  return result.ok
    ? { ok: true, report: result.data }
    : { ok: false, message: result.message };
}
