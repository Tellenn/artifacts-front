import { redirect } from "next/navigation";

/** Ancienne page Tâches : la section vit désormais sous Personnages. */
export default function TasksPage() {
  redirect("/?section=taches");
}
