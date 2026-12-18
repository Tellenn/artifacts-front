import { redirect } from "next/navigation";

/** Ancienne page Historique : désormais une modale sur Personnages. */
export default function HistoryPage() {
  redirect("/?history=1");
}
