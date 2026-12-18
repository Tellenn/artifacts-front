import { redirect } from "next/navigation";

/** Ancienne page Grand Exchange : fusionnée dans Échanges. */
export default function GrandExchangePage() {
  redirect("/exchange?tab=ge");
}
