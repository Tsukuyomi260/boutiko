import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarCheck, FileText, Package, PlayCircle, Plus, type LucideIcon } from "lucide-react";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/share-buttons";
import { formatMoney } from "@/lib/format";
import { checkoutUrl, productUrl } from "@/lib/links";
import { PRODUCT_TYPES, type ProductStatus, type ProductType } from "@/lib/products";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Produits" };

const TYPE_ICONS: Record<ProductType, LucideIcon> = { file: FileText, course: PlayCircle, service: CalendarCheck };

const STATUS: Record<ProductStatus, { label: string; tone: "success" | "neutral" | "warning" }> = {
  published: { label: "En ligne", tone: "success" },
  draft: { label: "Brouillon", tone: "warning" },
  archived: { label: "Archivé", tone: "neutral" },
};

type Row = {
  id: string;
  type: ProductType;
  status: ProductStatus;
  name: string;
  slug: string;
  cover_url: string | null;
  price_amount: number;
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
    .select("id, type, status, name, slug, cover_url, price_amount, currency")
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
        return (
          <li key={p.id} className="flex flex-col gap-3 rounded-card border border-line-strong p-3.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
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
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-muted">
                  <span className="font-semibold text-ink tabular-nums">
                    {p.price_amount ? formatMoney(p.price_amount, p.currency) : "Gratuit"}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{PRODUCT_TYPES[p.type].label}</span>
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                </span>
              </div>
            </div>
            {p.status === "published" ? (
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                <CopyButton value={checkoutUrl(store.slug, p.slug)} label="Lien de paiement" size="sm" variant="primary" />
                <CopyButton value={productUrl(store.slug, p.slug)} label="Page produit" size="sm" />
              </div>
            ) : null}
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
        <div key={i} className="h-[84px] rounded-card border border-line-strong" />
      ))}
    </div>
  );
}
