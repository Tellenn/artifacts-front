"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { CommandOutcome } from "@/lib/commands";
import { submitManualOrder } from "@/app/commands/actions";
import type {
  ManualOrderForm as ManualOrderBody,
  ManualOrderKind,
} from "@/app/commands/actions";

const KINDS: { value: ManualOrderKind; label: string }[] = [
  { value: "gather", label: "Récolter" },
  { value: "fight", label: "Combattre" },
  { value: "group-up", label: "Group-up (boss)" },
  { value: "grind", label: "Grinder un drop" },
  { value: "merchant-sell", label: "Vendre au marchand" },
  { value: "craft", label: "Fabriquer un item" },
];

/** Champs texte du formulaire, tous optionnels selon le type d'ordre. */
interface Fields {
  code: string;
  monster: string;
  npc: string;
  quantity: string;
  character: string;
}

const EMPTY: Fields = {
  code: "",
  monster: "",
  npc: "",
  quantity: "",
  character: "",
};

export function ManualOrderForm({ characters }: { characters: string[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<ManualOrderKind>("gather");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CommandOutcome | null>(null);

  function set(name: keyof Fields, value: string) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const quantity = fields.quantity === "" ? undefined : Number(fields.quantity);
    if (quantity !== undefined && (!Number.isInteger(quantity) || quantity <= 0)) {
      setResult({ ok: false, message: "Quantité invalide (entier > 0)." });
      return;
    }
    if (needsCode(kind) && !fields.code.trim()) {
      setResult({ ok: false, message: "Le code de l'item est requis." });
      return;
    }
    if (needsMonster(kind) && !fields.monster.trim()) {
      setResult({ ok: false, message: "Le code du monstre est requis." });
      return;
    }
    if (kind === "merchant-sell" && !fields.npc.trim()) {
      setResult({ ok: false, message: "Le code du marchand (npc) est requis." });
      return;
    }
    if (kind === "grind" && quantity === undefined) {
      setResult({ ok: false, message: "La quantité est requise pour un grind." });
      return;
    }

    const body: ManualOrderBody = {
      kind,
      code: fields.code.trim() || undefined,
      monster: fields.monster.trim() || undefined,
      npc: fields.npc.trim() || undefined,
      quantity,
      character: fields.character || undefined,
    };

    setPending(true);
    const outcome = await submitManualOrder(body);
    setPending(false);
    setResult(outcome);
    if (outcome.ok) {
      setFields((current) => ({ ...EMPTY, character: current.character }));
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Ordre">
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as ManualOrderKind)}
            className={inputClass}
          >
            {KINDS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </Field>

        {needsMonster(kind) && (
          <Field label="Monstre">
            <input
              value={fields.monster}
              onChange={(event) => set("monster", event.target.value)}
              placeholder="chicken"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
        )}

        {needsCode(kind) && (
          <Field label="Item">
            <input
              value={fields.code}
              onChange={(event) => set("code", event.target.value)}
              placeholder="copper_ore"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
        )}

        {kind === "merchant-sell" && (
          <Field label="Marchand (npc)">
            <input
              value={fields.npc}
              onChange={(event) => set("npc", event.target.value)}
              placeholder="nom_du_marchand"
              autoComplete="off"
              className={inputClass}
            />
          </Field>
        )}

        <Field label="Quantité">
          <input
            type="number"
            min={1}
            value={fields.quantity}
            onChange={(event) => set("quantity", event.target.value)}
            placeholder={kind === "gather" ? "1 sac" : "1"}
            className={`${inputClass} w-28`}
          />
        </Field>

        <Field label="Personnage">
          <select
            value={fields.character}
            onChange={(event) => set("character", event.target.value)}
            className={inputClass}
          >
            <option value="">Auto (routage par rôle)</option>
            {characters.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gray-100 px-4 py-1.5 text-sm font-medium text-gray-950 transition-colors hover:bg-white disabled:opacity-40"
        >
          {pending ? "Envoi…" : "Envoyer"}
        </button>
      </div>

      {result && (
        <p className={`text-sm ${result.ok ? "text-emerald-400" : "text-red-400"}`}>
          {result.message}
        </p>
      )}
    </form>
  );
}

const inputClass =
  "rounded-lg border border-gray-700 bg-gray-950 px-3 py-1.5 text-sm placeholder:text-gray-600 focus:border-gray-500 focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-gray-500">{label}</span>
      {children}
    </label>
  );
}

function needsMonster(kind: ManualOrderKind): boolean {
  return kind === "fight" || kind === "group-up" || kind === "grind";
}

function needsCode(kind: ManualOrderKind): boolean {
  return (
    kind === "gather" ||
    kind === "grind" ||
    kind === "merchant-sell" ||
    kind === "craft"
  );
}
