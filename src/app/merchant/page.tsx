import { redirect } from "next/navigation";

/** Ancienne page Marchand : fusionnée dans Échanges. */
export default function MerchantPage() {
  redirect("/exchange?tab=merchant");
}
