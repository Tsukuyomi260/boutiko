import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney, formatNumber } from "@/lib/format";
import { storeUrl } from "@/lib/links";
import { createClient } from "@/lib/supabase/server";
import { StoreStatusButton } from "./store-status-button";

export const metadata: Metadata = { title: "Boutiques" };

type Row = {
  id: string;
  name: string;
  slug: string;
  status: string;
  owner_email: string | null;
  created_at: string;
  products: number;
  sales: number;
  revenue: number;
  commission: number;
  balance: number;
};

export default function AdminStoresPage(props: PageProps<"/admin/boutiques">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Boutiques</h1>
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
        <List {...props} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: PageProps<"/admin/boutiques">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_stores", { p_search: q || null, p_limit: 300 });
  if (error) return <p className="text-sm text-danger">Liste indisponible : {error.message}</p>;
  const rows = (data ?? []) as Row[];

  return (
    <>
      <form action="/admin/boutiques" className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nom, adresse ou e-mail du vendeur"
          aria-label="Rechercher une boutique"
          className="h-11 w-full rounded-field border border-line-strong bg-white pr-3 pl-10 text-base focus:border-brand focus:outline-none"
        />
      </form>
      <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
        {rows.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <strong className="text-[15px]">{s.name}</strong>
                <Badge tone={s.status === "active" ? "success" : "danger"}>{s.status === "active" ? "Active" : s.status === "suspended" ? "Suspendue" : "Fermée"}</Badge>
                <a href={storeUrl(s.slug)} target="_blank" rel="noopener noreferrer" className="text-ink-muted hover:text-ink" aria-label="Ouvrir la boutique">
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>
              </span>
              <span className="truncate text-[13px] text-ink-muted">
                {s.slug}.boutiko.site · {s.owner_email}
              </span>
              <span className="text-xs text-ink-muted tabular-nums">
                {formatNumber(Number(s.products))} produit(s) · {formatNumber(Number(s.sales))} vente(s) · {formatMoney(Number(s.revenue), "XOF")} vendus ·
                commission {formatMoney(Number(s.commission), "XOF")} · solde {formatMoney(Number(s.balance), "XOF")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a href={`/admin/produits?boutique=${s.id}&vue=tous`} className="pressable flex h-9 items-center rounded-[8px] px-2.5 text-[13px] font-semibold text-brand-2 hover:bg-subtle">
                Voir les produits
              </a>
              <StoreStatusButton id={s.id} slug={s.slug} status={s.status} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
