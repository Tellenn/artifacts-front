"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ManualTaskReport, ManualTaskState } from "@/types/manual-task";
import { cancelManualOrder } from "@/app/commands/actions";

const STATE_STYLES: Record<ManualTaskState, string> = {
  QUEUED: "bg-sky-500/15 text-sky-300",
  RUNNING: "bg-amber-500/15 text-amber-300",
  WAITING: "bg-purple-500/15 text-purple-300",
  DONE: "bg-emerald-500/15 text-emerald-300",
  FAILED: "bg-red-500/15 text-red-300",
  CANCELLED: "bg-gray-500/15 text-gray-400",
};

function timeOf(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
}

export function ManualOrdersPanel({ reports }: { reports: ManualTaskReport[] }) {
  if (reports.length === 0) {
    return (
      <p className="text-sm text-gray-500 bg-gray-900 border border-gray-800 rounded-xl px-4 py-6 text-center">
        Aucun ordre manuel récent.
      </p>
    );
  }

  return (
    <ul className="rounded-xl bg-gray-900 border border-gray-800 divide-y divide-gray-800 overflow-hidden">
      {reports.map((report) => (
        <OrderRow key={report.id} report={report} />
      ))}
    </ul>
  );
}

function OrderRow({ report }: { report: ManualTaskReport }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const cancellable = report.state === "QUEUED" || report.state === "WAITING";

  async function handleCancel() {
    setPending(true);
    const outcome = await cancelManualOrder(report.id);
    setPending(false);
    if (outcome.ok) {
      router.refresh();
    } else {
      setMessage(outcome.message);
    }
  }

  return (
    <li className="px-4 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-gray-500">#{report.id}</span>
        <span className="font-medium text-gray-200">{report.order}</span>
        <span
          className={`rounded-full px-1.5 py-px text-xs font-medium ${STATE_STYLES[report.state]}`}
        >
          {report.state}
        </span>
        <span className="text-xs text-gray-500">
          {report.runner} · {timeOf(report.submittedAt)}
        </span>
        {cancellable && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={pending}
            className="ml-auto rounded-lg border border-gray-700 px-2.5 py-0.5 text-xs text-gray-300 transition-colors hover:border-red-500 hover:text-red-300 disabled:opacity-40"
          >
            {pending ? "…" : "Annuler"}
          </button>
        )}
      </div>
      {report.detail && (
        <p className="mt-1 text-xs text-gray-400">{report.detail}</p>
      )}
      {message && <p className="mt-1 text-xs text-red-400">{message}</p>}
    </li>
  );
}
