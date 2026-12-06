import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Package, Pencil, Plus } from "lucide-react";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { checkoutUrl, displayUrl } from "@/lib/links";
import { fromStoredPricing, PRODUCT_TYPES, type ProductStatus, type ProductType } from "@/lib/products";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { PriceLine, TYPE_ICONS } from "./_components/product-bits";
import { ShareLinksButton } from "./_components/product-links";

export const metadata: Metadata = { title: "Produits" };

const STATUS: Record<Exclude<ProductStatus, "archived">, { label: string; tone: "success" | "warning" }> = {
  published: { label: "En ligne", tone: "success" },
  draft: { label: "Brouillon", tone: "warning" },
};

type Row = {
  id: string;
  type: ProductType;
  status: Exclude<ProductStatus, "archived">;
  name: string;
  slug: string;
  cover_url: string | null;
  price_amount: number;
  compare_at_amount: number | null;
  currency: string;
};

export default function ProductsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-6 lg:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Produits</h1>
        <ButtonLink href={ADD_PRODUCT_HREF} size="md">
          <Plus aria-hidden className="turn" strokeWidth={2.4} />
          <span className="hidden sm:inline">Ajouter un produit</span>
          <span className="sm:hidden">Ajouter</span>
        </ButtonLink>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <ProductList />
      </Suspense>
    </div>
  );
}

async function ProductList() {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, type, status, name, slug, cover_url, price_amount, compare_at_amount, currency")
    .eq("store_id", store.id)
    .neq("status", "archived")
    .order("created_at", { ascending: false });
  const products = (data ?? []) as Row[];

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
          <Package aria-hidden className="size-6" strokeWidth={1.8} />
        </span>
        <div className="flex flex-col gap-1">
          <strong className="text-base font-semibold">Aucun produit pour l&apos;instant</strong>
          <span className="text-sm text-ink-muted">Ajoutez votre premier produit : cela prend 2 minutes.</span>
        </div>
        <ButtonLink href={ADD_PRODUCT_HREF} size="lg" className="mt-2">
          <Plus aria-hidden className="turn" strokeWidth={2.4} />
          Ajouter un produit
        </ButtonLink>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {products.map((p) => {
        const Icon = TYPE_ICONS[p.type];
        const status = STATUS[p.status];
        const pricing = fromStoredPricing(Number(p.price_amount), p.compare_at_amount == null ? null : Number(p.compare_at_amount));
        const editHref = `/dashboard/produits/${p.id}`;
        return (
          <li key={p.id} className="flex flex-col gap-2.5 rounded-card border border-line-strong p-3 transition-colors hover:border-[#c9c9cd]">
            <div className="flex items-center gap-3">
              <Link href={editHref} className="pressable flex min-w-0 flex-1 items-center gap-3 rounded-[10px]">
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-tint text-brand">
                  {p.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_url} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <Icon aria-hidden className="size-6" strokeWidth={1.6} />
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <strong className="truncate text-[15px] font-semibold">{p.name}</strong>
                  <PriceLine base={pricing.base} promo={pricing.promo} currency={p.currency} />
                  <span className="flex items-center gap-2 text-xs text-ink-muted">
                    <Badge tone={status.tone} dot className="px-2 py-0 text-[11px]">
                      {status.label}
                    </Badge>
                    <span className="truncate">{PRODUCT_TYPES[p.type].label}</span>
                  </span>
                </div>
              </Link>
              <div className="flex shrink-0 items-center gap-1.5">
                {p.status === "published" ? (
                  <ShareLinksButton storeSlug={store.slug} productSlug={p.slug} name={p.name} />
                ) : null}
                <Link
                  href={editHref}
                  aria-label={`Modifier ${p.name}`}
                  title="Modifier"
                  className="pressable flex size-11 items-center justify-center rounded-field border border-line-strong bg-white text-ink hover:bg-sidebar"
                >
                  <Pencil aria-hidden className="size-[18px]" strokeWidth={2} />
                </Link>
              </div>
            </div>
            {/* Lien de paiement, visible d'un coup d'œil */}
            <div className="truncate border-t border-line pt-2.5 text-[13px]">
              {p.status === "published" ? (
                <span className="text-ink-muted">
                  Lien de paiement :{" "}
                  <span className="font-medium text-brand-2 select-all">{displayUrl(checkoutUrl(store.slug, p.slug))}</span>
                </span>
              ) : (
                <span className="text-ink-muted">Brouillon : mettez-le en ligne pour obtenir ses liens.</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[118px] rounded-card border border-line-strong" />
      ))}
    </div>
  );
}
