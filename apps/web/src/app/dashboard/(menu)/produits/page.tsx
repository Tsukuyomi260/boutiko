import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Globe, Package, PenLine, Pencil, Plus } from "lucide-react";
import { ADD_PRODUCT_HREF } from "@/components/dashboard/nav";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { fromStoredPricing, PRODUCT_TYPES, type ProductStatus, type ProductType } from "@/lib/products";
import { getStats, type StoreStats } from "@/lib/stats";
import { getMyStore, type MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { PriceLine, ProductThumb } from "@/app/dashboard/produits/_components/product-bits";
import { CopyPaymentLink, ShareLinksButton } from "@/app/dashboard/produits/_components/product-links";

export const metadata: Metadata = { title: "Produits" };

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
    <Page>
      <PageHeader
        title="Produits"
        description="Vos produits et leurs liens de paiement."
        // Sur téléphone, le bouton « + » du bas de l'écran fait la même chose.
        actions={<AddButton className="max-lg:hidden" />}
      />
      <Suspense fallback={<ListSkeleton />}>
        <ProductList />
      </Suspense>
    </Page>
  );
}

function AddButton({ className }: { className?: string }) {
  return (
    <ButtonLink href={ADD_PRODUCT_HREF} className={className}>
      <Plus aria-hidden className="turn" strokeWidth={2.4} />
      Ajouter un produit
    </ButtonLink>
  );
}

const GRID = "grid grid-cols-1 gap-3 lg:gap-4 xl:grid-cols-2";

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
      <EmptyState icon={Package} title="Aucun produit pour l'instant" action={<AddButton />}>
        Ebook, formation, coaching… Ajoutez votre premier produit en 2 minutes et partagez son lien.
      </EmptyState>
    );
  }

  // Les ventes arrivent après la liste : on n'attend pas les statistiques pour l'afficher.
  const stats = getStats(store, 30).catch(() => null);
  return (
    <ul className={GRID}>
      {products.map((p) => (
        <ProductRow key={p.id} product={p} store={store} stats={stats} />
      ))}
    </ul>
  );
}

function ProductRow({ product: p, store, stats }: { product: Row; store: MyStore; stats: Promise<StoreStats | null> }) {
  const pricing = fromStoredPricing(Number(p.price_amount), p.compare_at_amount == null ? null : Number(p.compare_at_amount));
  const editHref = `/dashboard/produits/${p.id}`;
  const online = p.status === "published";
  return (
    <li className="flex flex-col gap-3.5 rounded-card border border-line-strong bg-white p-3.5 lg:gap-4 lg:rounded-[26px] lg:p-5">
      <Link href={editHref} className="flex items-center gap-3.5 rounded-[20px] lg:gap-5">
        <ProductThumb coverUrl={p.cover_url} type={p.type} className="size-[92px] rounded-[20px] lg:size-[116px] lg:rounded-[24px]" />
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <Badge tone={online ? "success" : "warning"} icon={online ? Globe : PenLine}>
            {online ? "En ligne" : "Brouillon"}
          </Badge>
          <strong className="line-clamp-2 text-base leading-snug font-semibold tracking-[-0.02em] text-pretty lg:text-[17px]">{p.name}</strong>
          <PriceLine base={pricing.base} promo={pricing.promo} currency={p.currency} />
          <span className="text-sm text-ink-muted">
            {online ? (
              <>
                <span className="max-sm:hidden">{PRODUCT_TYPES[p.type].label}</span>
                <Suspense fallback={<span className="sm:hidden">{PRODUCT_TYPES[p.type].label}</span>}>
                  <RecentSales id={p.id} type={p.type} stats={stats} />
                </Suspense>
              </>
            ) : (
              "Vos clients ne le voient pas encore."
            )}
          </span>
        </span>
      </Link>
      {online ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <ShareLinksButton storeSlug={store.slug} productSlug={p.slug} name={p.name} />
          <CopyPaymentLink storeSlug={store.slug} productSlug={p.slug} className="px-3 max-sm:hidden" />
          <ButtonLink href={editHref} variant="secondary" aria-label={`Modifier ${p.name}`}>
            <Pencil aria-hidden strokeWidth={2} />
            Modifier
          </ButtonLink>
        </div>
      ) : (
        <ButtonLink href={editHref} variant="soft" aria-label={`Continuer ${p.name}`}>
          <Pencil aria-hidden strokeWidth={2} />
          Continuer
        </ButtonLink>
      )}
    </li>
  );
}

/** « 12 ventes en 30 jours ». Sur téléphone, prend la place du type de produit. */
async function RecentSales({ id, type, stats }: { id: string; type: ProductType; stats: Promise<StoreStats | null> }) {
  const data = await stats;
  if (!data) return <span className="sm:hidden">{PRODUCT_TYPES[type].label}</span>;
  const sales = data.products.find((p) => p.id === id)?.sales ?? 0;
  return (
    <>
      <span aria-hidden className="max-sm:hidden">
        {" · "}
      </span>
      {sales} {sales > 1 ? "ventes" : "vente"} en 30 jours
    </>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden className={GRID}>
      {[0, 1, 2, 3].map((i) => (
        <SkeletonCard key={i} className="h-[182px] lg:h-[222px]" />
      ))}
    </div>
  );
}
