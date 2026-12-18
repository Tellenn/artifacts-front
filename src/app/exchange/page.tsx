import { ExchangeWorkspace } from "@/components/ExchangeWorkspace";
import { GrandExchangeView } from "@/components/GrandExchangeView";
import { MerchantView } from "@/components/MerchantView";

export const metadata = { title: "Échanges — Artifacts MMO" };

interface ExchangePageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function ExchangePage({ searchParams }: ExchangePageProps) {
  const { tab } = await searchParams;
  const initialTab = tab === "merchant" ? "merchant" : "ge";

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Échanges</h1>
        <p className="mt-1 text-sm text-gray-400">
          Grand Exchange et marchands fixes au même endroit.
        </p>
      </div>

      <ExchangeWorkspace
        initialTab={initialTab}
        ge={<GrandExchangeView />}
        merchant={<MerchantView />}
      />
    </main>
  );
}
