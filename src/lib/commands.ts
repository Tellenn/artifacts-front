import { API_BASE } from "@/lib/backend";
import {
  ManualTaskReport,
  ManualTaskState,
} from "@/types/manual-task";

/** Résultat prêt à afficher d'un ordre manuel. */
export interface CommandOutcome {
  ok: boolean;
  message: string;
  taskId?: number;
  state?: ManualTaskState;
}

/** Durée d'attente du résultat après soumission (le backend plafonne à 300 s). */
const DEFAULT_WAIT_SECONDS = 30;

function isTerminal(state: ManualTaskState): boolean {
  return state === "DONE" || state === "FAILED" || state === "CANCELLED";
}

/** Message d'erreur du backend (ProblemDetail, erreur Spring, ou statut seul). */
async function errorMessage(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    detail?: unknown;
    message?: unknown;
    error?: unknown;
  } | null;
  const detail = payload?.detail ?? payload?.message ?? payload?.error;
  if (typeof detail === "string" && detail.length > 0) return detail;
  return `Refusé (${response.status}).`;
}

/** POST un ordre manuel ; renvoie son rapport initial (202). */
async function submitCommand(
  path: string,
  body: unknown,
): Promise<ManualTaskReport> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (response.status === 202 || response.ok) {
    return response.json();
  }
  throw new Error(await errorMessage(response));
}

/**
 * Attend la fin d'un ordre (`GET /commands/manual/{id}?wait=true`) : le backend
 * bloque jusqu'à l'état terminal ou le timeout, et renvoie le dernier état.
 * `null` si l'ordre est introuvable ou le backend injoignable.
 */
async function waitForReport(
  id: number,
  timeoutSeconds: number,
): Promise<ManualTaskReport | null> {
  try {
    const response = await fetch(
      `${API_BASE}/commands/manual/${id}?wait=true&timeoutSeconds=${timeoutSeconds}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

/** Rapport → message d'UI : `ok` tant que l'ordre n'a pas échoué/été annulé. */
function outcomeOf(report: ManualTaskReport): CommandOutcome {
  const ok = report.state !== "FAILED" && report.state !== "CANCELLED";
  const message =
    report.detail ??
    (report.state === "DONE"
      ? "Ordre exécuté."
      : report.state === "WAITING"
        ? `Ordre #${report.id} en attente de matériaux : la crew les récolte.`
        : report.state === "QUEUED" || report.state === "RUNNING"
          ? `Ordre #${report.id} accepté (${report.state}).`
          : `Ordre #${report.id} : ${report.state}.`);
  return { ok, message, taskId: report.id, state: report.state };
}

/**
 * Soumet un ordre puis attend son résultat (borné) : la voie manuelle du
 * backend exécute un ordre par pass, l'attente évite de laisser l'UI muette.
 * `wait = false` rend le rapport initial tout de suite (file d'ordres).
 */
export async function runCommand(
  path: string,
  body: unknown,
  timeoutSeconds = DEFAULT_WAIT_SECONDS,
  wait = true,
): Promise<CommandOutcome> {
  let report: ManualTaskReport;
  try {
    report = await submitCommand(path, body);
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Backend injoignable.",
    };
  }

  if (wait && !isTerminal(report.state)) {
    const final = await waitForReport(report.id, timeoutSeconds);
    if (final) report = final;
  }
  return outcomeOf(report);
}

/** Annule un ordre encore en file (`DELETE /commands/manual/{id}`). */
export async function cancelCommand(id: number): Promise<CommandOutcome> {
  try {
    const response = await fetch(`${API_BASE}/commands/manual/${id}`, {
      method: "DELETE",
      cache: "no-store",
    });
    if (!response.ok) {
      return { ok: false, message: await errorMessage(response) };
    }
    return outcomeOf(await response.json());
  } catch {
    return { ok: false, message: "Backend injoignable." };
  }
}
