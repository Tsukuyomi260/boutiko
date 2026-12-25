import type { Metadata } from "next";
import { Suspense } from "react";
import { Search, Store } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { PillNav } from "@/components/ui/pill-nav";
import { SearchField } from "@/components/ui/search-field";
import { SortSelect } from "@/components/ui/sort-select";
import { ADMIN_MAX, adminDates, getStoreLooks, listAdminStores, type AdminStore } from "@/lib/admin-data";
import { StoreList } from "./store-list";

export const metadata: Metadata = { title: "Boutiques" };

const PATH = "/admin/boutiques";
const PER_PAGE = 25;

const SORTS: { key: string; label: string; compare?: (a: AdminStore, b: AdminStore) => number }[] = [
  { key: "recentes", label: "Récentes" },
  { key: "ventes", label: "Ventes", compare: (a, b) => b.sales - a.sales },
  { key: "solde", label: "Solde", compare: (a, b) => b.balance - a.balance },
];

export default function AdminStoresPage(props: PageProps<"/admin/boutiques">) {
  return (
    <Page>
      <PageHeader title="Boutiques" description="Touchez une boutique pour voir ses chiffres ou la suspendre." bell={false} />
      <Suspense fallback={<StoresSkeleton />}>
        <Stores {...props} />
      </Suspense>
    </Page>
  );
}

async function Stores({ searchParams }: PageProps<"/admin/boutiques">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const sort = SORTS.find((s) => s.key === sp.tri) ?? SORTS[0];
  const onlyBlocked = sp.vue === "suspendues";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const all = await listAdminStores(q);
  const blocked = all.filter((s) => s.status !== "active");
  const rows = onlyBlocked ? blocked : all;
  const shown = (sort.compare ? rows.toSorted(sort.compare) : rows).slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const looks = await getStoreLooks(shown.map((s) => s.id));
  const dates = adminDates();

  const href = (change: { q?: string; tri?: string; suspendues?: boolean; page?: number }) => {
    const now = { q, tri: sort.key, suspendues: onlyBlocked, page: 1, ...change };
    const params = new URLSearchParams();
    if (now.suspendues) params.set("vue", "suspendues");
    if (now.tri !== SORTS[0].key) params.set("tri", now.tri);
    if (now.q) params.set("q", now.q);
    if (now.page > 1) params.set("page", String(now.page));
    const qs = params.toString();
    return `${PATH}${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-3 lg:gap-0 lg:rounded-[26px] lg:border lg:border-line-strong lg:bg-white">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:px-[26px] lg:pt-5 lg:pb-3">
        <SearchField
          action={PATH}
          value={q}
          placeholder="Nom, adresse ou e-mail"
          label="Rechercher une boutique"
          keep={{ ...(onlyBlocked ? { vue: "suspendues" } : {}), ...(sort === SORTS[0] ? {} : { tri: sort.key }) }}
          clearHref={href({ q: "" })}
          className="lg:order-last lg:max-w-[310px] lg:min-w-[240px] lg:flex-1"
        />
        <div className="flex items-center gap-1.5 lg:flex-1 lg:justify-between lg:gap-2">
          <PillNav
            ariaLabel="Filtrer les boutiques"
            items={[
              { href: href({ suspendues: false }), label: "Toutes", active: !onlyBlocked, count: all.length },
              ...(blocked.length > 0 || onlyBlocked ? [{ href: href({ suspendues: true }), label: "Suspendues", active: onlyBlocked, count: blocked.length }] : []),
            ]}
            className="mr-0 min-w-0 flex-1 pr-0 sm:mr-0 sm:pr-0"
          />
          <SortSelect value={sort.key} options={SORTS.map((s) => ({ value: s.key, label: s.label, href: href({ tri: s.key }) }))} />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={q ? Search : Store}
          title={q ? "Aucune boutique trouvée" : onlyBlocked ? "Aucune boutique suspendue" : "Pas encore de boutique"}
          action={
            q || onlyBlocked ? (
              <ButtonLink href={PATH} variant="secondary">
                Voir toutes les boutiques
              </ButtonLink>
            ) : null
          }
          className="lg:border-0"
        >
          {q ? `Rien ne correspond à «\u00a0${q}\u00a0».` : null}
        </EmptyState>
      ) : (
        <>
          <StoreList
            stores={shown.map((s) => {
              const look = looks.get(s.id) ?? { currency: "XOF", logoUrl: null, accentColor: "#0d6a6a" };
              return { ...s, ...look, day: dates.date(s.createdAt) };
            })}
          />
          <Pager page={page} pages={Math.ceil(rows.length / PER_PAGE)} href={(n) => href({ page: n })} className="px-1.5 pt-1 lg:border-t lg:border-line lg:px-[26px] lg:py-4" />
          {all.length >= ADMIN_MAX ? <p className="px-1.5 text-sm text-ink-muted lg:px-[26px] lg:pb-4">Seules les {ADMIN_MAX} boutiques les plus récentes sont affichées. Pour les autres, passez par la recherche.</p> : null}
        </>
      )}
    </div>
  );
}

function StoresSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="h-12 rounded-full border border-line-strong bg-white lg:hidden" />
      <div className="flex justify-between gap-2 lg:hidden">
        <div className="h-10 w-[104px] rounded-full border border-line-strong bg-white" />
        <div className="h-10 w-[116px] rounded-full border border-line-strong bg-white" />
      </div>
      <SkeletonCard className="h-[460px]" />
    </div>
  );
}
