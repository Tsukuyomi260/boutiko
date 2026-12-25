import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Package, Search, X } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { LinkPending } from "@/components/ui/link-pending";
import { Pager } from "@/components/ui/pager";
import { PillNav } from "@/components/ui/pill-nav";
import { SearchField } from "@/components/ui/search-field";
import { ADMIN_MAX, adminDates, listAdminProducts } from "@/lib/admin-data";
import type { ProductStatus } from "@/lib/products";
import { ProductGrid } from "./product-review";
import { toReviewItem } from "./review-item";

export const metadata: Metadata = { title: "Produits" };

const PATH = "/admin/produits";
const PER_PAGE = 24;

const VIEWS: { key: string; label: string; status: ProductStatus | null }[] = [
  { key: "en-ligne", label: "En ligne", status: "published" },
  { key: "brouillons", label: "Brouillons", status: "draft" },
  { key: "tous", label: "Tous", status: null },
];

export default function AdminProductsPage(props: PageProps<"/admin/produits">) {
  return (
    <Page>
      <PageHeader title="Produits" description="Touchez un produit pour voir ce qu'il contient." bell={false} />
      <Suspense fallback={<ProductsSkeleton />}>
        <Products {...props} />
      </Suspense>
    </Page>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Products({ searchParams }: PageProps<"/admin/produits">) {
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.key === sp.vue) ?? VIEWS[0];
  const q = str(sp.q).trim().slice(0, 80);
  const store = /^[0-9a-f-]{36}$/i.test(str(sp.boutique)) ? str(sp.boutique) : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const products = await listAdminProducts({ search: q, status: view.status, storeId: store || null });
  const dates = adminDates();

  const href = (change: { vue?: string; q?: string; boutique?: string; page?: number }) => {
    const now = { vue: view.key, q, boutique: store, page: 1, ...change };
    const params = new URLSearchParams();
    if (now.vue !== VIEWS[0].key) params.set("vue", now.vue);
    if (now.q) params.set("q", now.q);
    if (now.boutique) params.set("boutique", now.boutique);
    if (now.page > 1) params.set("page", String(now.page));
    const qs = params.toString();
    return `${PATH}${qs ? `?${qs}` : ""}`;
  };
  const keep = { ...(view === VIEWS[0] ? {} : { vue: view.key }), ...(store ? { boutique: store } : {}) };

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchField action={PATH} value={q} placeholder="Produit ou boutique" label="Rechercher un produit" keep={keep} clearHref={href({ q: "" })} className="lg:order-last lg:w-[320px]" />
        <PillNav ariaLabel="Filtrer les produits" items={VIEWS.map((v) => ({ href: href({ vue: v.key }), label: v.label, active: v === view }))} />
      </div>
      {store ? (
        <Link href={href({ boutique: "" })} aria-label="Voir toutes les boutiques" className="pressable flex min-h-10 w-fit items-center gap-2 rounded-full bg-tint pr-2.5 pl-4 text-sm font-semibold text-brand hover:bg-tint-strong has-data-pending:opacity-60">
          {products[0]?.storeName ?? "Une seule boutique"}
          <X aria-hidden className="size-4" strokeWidth={2.4} />
          <LinkPending />
        </Link>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          icon={q ? Search : Package}
          title={q ? "Aucun produit trouvé" : "Aucun produit ici"}
          action={
            q || store ? (
              <ButtonLink href={`${PATH}?vue=tous`} variant="secondary">
                Voir tous les produits
              </ButtonLink>
            ) : null
          }
        >
          {q ? `Rien ne correspond à «\u00a0${q}\u00a0».` : null}
        </EmptyState>
      ) : (
        <>
          <ProductGrid products={products.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((p) => toReviewItem(p, dates))} showStatus={view.status === null} />
          <Pager page={page} pages={Math.ceil(products.length / PER_PAGE)} href={(n) => href({ page: n })} className="px-1.5 pt-1" />
          {products.length >= ADMIN_MAX ? <p className="px-1.5 text-sm text-ink-muted">Seuls les {ADMIN_MAX} produits les plus récents sont affichés. Pour les autres, passez par la recherche.</p> : null}
        </>
      )}
    </>
  );
}

function ProductsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 lg:gap-4">
      <div className="h-12 rounded-full border border-line-strong bg-white" />
      <div className="grid grid-cols-1 gap-3 lg:gap-4 xl:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} className="h-[162px]" />
        ))}
      </div>
    </div>
  );
}
