import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { ProductModeration } from "./product-moderation";

export const metadata: Metadata = { title: "Produits" };

type Row = {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  status: string;
  cover_url: string | null;
  summary: string | null;
  price_amount: number;
  compare_at_amount: number | null;
  currency: string;
  created_at: string;
  published_at: string | null;
  store_id: string;
  store_name: string;
  store_slug: string;
  store_status: string;
  owner_email: string | null;
  sales: number;
};

const VIEWS = [
  { key: "en-ligne", label: "En ligne", status: "published" },
  { key: "brouillons", label: "Brouillons", status: "draft" },
  { key: "tous", label: "Tous", status: null },
] as const;

export default function AdminProductsPage(props: PageProps<"/admin/produits">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-bold tracking-[-0.02em]">Produits</h1>
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
        <List {...props} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: PageProps<"/admin/produits">) {
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.key === sp.vue) ?? VIEWS[0];
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const store = typeof sp.boutique === "string" && /^[0-9a-f-]{36}$/i.test(sp.boutique) ? sp.boutique : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_products", { p_search: q || null, p_status: view.status, p_store: store, p_limit: 300 });
  if (error) return <p className="text-sm text-danger">Liste indisponible : {error.message}</p>;
  const rows = (data ?? []) as Row[];
  const href = (v: string) => {
    const p = new URLSearchParams();
    if (v !== "en-ligne") p.set("vue", v);
    if (q) p.set("q", q);
    if (store) p.set("boutique", store);
    const s = p.toString();
    return `/admin/produits${s ? `?${s}` : ""}`;
  };
  const fmt = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={href(v.key)}
            className={cn("flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold", v.key === view.key ? "border-ink bg-ink text-white" : "border-line-strong text-ink-soft hover:bg-sidebar")}
          >
            {v.label}
          </Link>
        ))}
        {store ? (
          <Link href="/admin/produits" className="text-[13px] font-semibold text-brand-2">
            {rows[0]?.store_name ? `Boutique : ${rows[0].store_name}` : "Une boutique"} · tout afficher
          </Link>
        ) : null}
      </div>

      <form action="/admin/produits" className="relative">
        {view.key !== "en-ligne" ? <input type="hidden" name="vue" value={view.key} /> : null}
        {store ? <input type="hidden" name="boutique" value={store} /> : null}
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nom du produit ou de la boutique"
          aria-label="Rechercher un produit"
          className="h-11 w-full rounded-field border border-line-strong bg-white pr-3 pl-10 text-base focus:border-brand focus:outline-none"
        />
      </form>

      {rows.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line-strong px-6 py-12 text-center text-sm text-ink-muted">Aucun produit.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
              <div className="size-20 shrink-0 overflow-hidden rounded-card bg-tint">
                {p.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.cover_url} alt="" loading="lazy" className="size-full object-cover" />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <strong className="text-[15px] leading-snug">{p.name}</strong>
                  <Badge tone={p.status === "published" ? "success" : p.status === "draft" ? "warning" : "neutral"}>
                    {p.status === "published" ? "En ligne" : p.status === "draft" ? "Brouillon" : "Supprimé"}
                  </Badge>
                  {p.store_status !== "active" ? <Badge tone="danger">Boutique suspendue</Badge> : null}
                </span>
                <span className="text-[13px] text-ink-muted">
                  <Link href={`/admin/produits?boutique=${p.store_id}&vue=tous`} className="font-semibold text-ink-soft hover:underline">
                    {p.store_name}
                  </Link>{" "}
                  · {p.owner_email} · {PRODUCT_TYPES[p.type]?.label ?? p.type}
                </span>
                <span className="text-[13px] tabular-nums">
                  <strong>{formatMoney(Number(p.price_amount), p.currency)}</strong>
                  {p.compare_at_amount && Number(p.compare_at_amount) > Number(p.price_amount) ? (
                    <span className="ml-1.5 text-ink-muted line-through">{formatMoney(Number(p.compare_at_amount), p.currency)}</span>
                  ) : null}
                  <span className="text-ink-muted">
                    {" "}
                    · {Number(p.sales)} vente(s) · {p.published_at ? `en ligne depuis le ${fmt(p.published_at)}` : `créé le ${fmt(p.created_at)}`}
                  </span>
                </span>
                {p.summary ? <p className="line-clamp-2 text-[13px] text-ink-soft">{p.summary}</p> : null}
                <div className="pt-1">
                  <ProductModeration id={p.id} storeSlug={p.store_slug} slug={p.slug} status={p.status} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
