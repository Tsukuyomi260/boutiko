import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download, MessageCircle, Search, Users } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Flag } from "@/components/storefront/flag";
import { buttonClasses, ButtonLink, iconButtonClasses } from "@/components/ui/button";
import { DataRow, DataTable, rowLink, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { PillNav } from "@/components/ui/pill-nav";
import { SearchField } from "@/components/ui/search-field";
import { SortSelect } from "@/components/ui/sort-select";
import { cn } from "@/lib/cn";
import { findCountry } from "@/lib/countries";
import { countCustomers, CUSTOMER_SORTS, CUSTOMERS_PER_PAGE, listCustomers, type CustomerRow, type CustomerSort } from "@/lib/customers";
import { storeDates, timeZoneFor, type StoreDates } from "@/lib/dates";
import { formatMoneyShort, plural } from "@/lib/format";
import { initials } from "@/lib/slug";
import { getMyStore, type MyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Clients" };

const PATH = "/dashboard/clients";

export default function CustomersPage(props: PageProps<"/dashboard/clients">) {
  return (
    <Page>
      <PageHeader
        title="Clients"
        description="Vos acheteurs, et ceux qui ont essayé."
        actions={
          <Suspense fallback={null}>
            <ExportLink />
          </Suspense>
        }
      />
      <Suspense fallback={<CustomersSkeleton />}>
        <Customers {...props} />
      </Suspense>
    </Page>
  );
}

async function ExportLink() {
  const store = await getMyStore();
  if (!store || (await countCustomers(store)).tous === 0) return null;
  return (
    <a href={`${PATH}/export`} aria-label="Exporter les clients (CSV)" className={buttonClasses({ variant: "secondary", className: "max-lg:size-12 max-lg:px-0" })}>
      <Download aria-hidden strokeWidth={2} />
      <span className="max-lg:hidden">Exporter</span>
    </a>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Customers({ searchParams }: PageProps<"/dashboard/clients">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const q = str(sp.q).slice(0, 80);
  const onlyBuyers = str(sp.vue) !== "tous";
  const sort = (CUSTOMER_SORTS.some((s) => s.key === sp.tri) ? sp.tri : "recent") as CustomerSort;
  const page = Math.max(1, Math.min(1000, Number(str(sp.page)) || 1));

  const [{ rows, total }, counts] = await Promise.all([listCustomers(store, { q, onlyBuyers, sort, page }), countCustomers(store)]);
  const pages = Math.max(1, Math.ceil(total / CUSTOMERS_PER_PAGE));
  const dates = storeDates(timeZoneFor(store.country));
  const href = (p: { tous?: boolean; tri?: CustomerSort; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    if (p.tous ?? !onlyBuyers) params.set("vue", "tous");
    const tri = p.tri ?? sort;
    if (tri !== "recent") params.set("tri", tri);
    const query = p.q ?? q;
    if (query) params.set("q", query);
    if (p.page && p.page > 1) params.set("page", String(p.page));
    const qs = params.toString();
    return `${PATH}${qs ? `?${qs}` : ""}`;
  };

  if (counts.tous === 0) {
    return (
      <EmptyState icon={Users} title="Pas encore de client" action={<ButtonLink href="/dashboard/produits">Voir mes produits</ButtonLink>}>
        Chaque personne qui passe par votre page de paiement apparaîtra ici, avec ses achats et son contact.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:gap-0 lg:rounded-[26px] lg:border lg:border-line-strong lg:bg-white">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:px-[26px] lg:pt-5 lg:pb-3">
        <SearchField
          action={PATH}
          value={q}
          placeholder="Nom, e-mail ou téléphone"
          label="Rechercher un client"
          keep={{ ...(onlyBuyers ? {} : { vue: "tous" }), ...(sort === "recent" ? {} : { tri: sort }) }}
          clearHref={href({ q: "" })}
          className="lg:order-last lg:max-w-[310px] lg:min-w-[240px] lg:flex-1"
        />
        <div className="flex items-center gap-1.5 lg:flex-1 lg:justify-between lg:gap-2">
          <PillNav
            ariaLabel="Filtrer les clients"
            items={[
              { href: href({ tous: false }), label: "Acheteurs", active: onlyBuyers, count: counts.acheteurs },
              { href: href({ tous: true }), label: "Tous", active: !onlyBuyers, count: counts.tous },
            ]}
            className="mr-0 min-w-0 flex-1 pr-0 sm:mr-0 sm:pr-0"
          />
          <SortSelect value={sort} options={CUSTOMER_SORTS.map((s) => ({ value: s.key, label: s.label, href: href({ tri: s.key }) }))} />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={q ? Search : Users}
          title={q ? "Aucun client trouvé" : "Pas encore d'acheteur"}
          action={
            <ButtonLink href={q ? href({ q: "" }) : href({ tous: true })} variant="secondary">
              {q ? "Effacer la recherche" : "Voir ceux qui ont essayé"}
            </ButtonLink>
          }
          className="lg:border-0"
        >
          {q ? `Rien ne correspond à «\u00a0${q}\u00a0».` : "Certains sont allés jusqu'au paiement\u00a0: un message peut suffire à les aider."}
        </EmptyState>
      ) : (
        <>
          <CustomerList rows={rows} store={store} dates={dates} />
          <CustomerTable rows={rows} store={store} dates={dates} />
          <Pager page={page} pages={pages} href={(p) => href({ page: p })} className="px-1.5 pt-1 lg:border-t lg:border-line lg:px-[26px] lg:py-4" />
        </>
      )}
    </div>
  );
}

type RowsProps = { rows: CustomerRow[]; store: MyStore; dates: StoreDates };

const ordersHref = (c: CustomerRow) => `/dashboard/commandes?q=${encodeURIComponent(c.email)}`;
const activity = (c: CustomerRow) => (c.paidOrders > 0 ? plural(c.paidOrders, "achat") : `${plural(c.attempts, "essai")}, pas d'achat`);

/** Téléphone : une ligne par client, avec WhatsApp à portée de pouce. */
function CustomerList({ rows, store, dates }: RowsProps) {
  return (
    <ul className="rounded-card border border-line-strong bg-white pr-2 pl-4 lg:hidden">
      {rows.map((c) => (
        <li key={c.id} className="flex items-center gap-1.5 border-t border-line first:border-0">
          <Link href={ordersHref(c)} className="pressable flex min-h-[70px] min-w-0 flex-1 items-center gap-3 py-2.5">
            <Initials customer={c} />
            <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[14.5px] font-semibold">{c.name ?? c.email}</span>
                {c.country ? <Flag code={c.country} className="h-[11px] w-[17px] rounded-[2px]" /> : null}
              </span>
              <span className="truncate text-[13px] text-ink-muted">
                {activity(c)} · {dates.shortDay(c.lastPaidAt ?? c.createdAt).toLowerCase()}
              </span>
            </span>
            {c.totalSpent > 0 ? <strong className="shrink-0 text-[14.5px] font-semibold tabular-nums">{formatMoneyShort(c.totalSpent, store.currency)}</strong> : null}
          </Link>
          <WhatsAppLink customer={c} storeName={store.name} />
        </li>
      ))}
    </ul>
  );
}

const COLUMNS: Column[] = [
  { label: "Client" },
  { label: "Contact" },
  { label: "Achats" },
  { label: "Dernière activité" },
  { label: "Total dépensé", right: true },
  { label: "WhatsApp", hideLabel: true },
];

function CustomerTable({ rows, store, dates }: RowsProps) {
  return (
    <DataTable columns={COLUMNS} className="hidden pb-2 lg:block">
      {rows.map((c) => {
        const country = findCountry(c.country);
        return (
          <DataRow key={c.id}>
            <th scope="row" className="w-[34%] max-w-0 text-left font-normal">
              <Link href={ordersHref(c)} className={cn("flex items-center gap-3", rowLink)}>
                <Initials customer={c} />
                <span className="flex min-w-0 flex-col leading-[1.4]">
                  <span className={cn("truncate", c.name ? "font-semibold" : "text-ink-muted")}>{c.name ?? "Sans nom"}</span>
                  {country ? (
                    <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                      <Flag code={country.code} className="h-[11px] w-[17px] rounded-[2px]" />
                      {country.name}
                    </span>
                  ) : null}
                </span>
              </Link>
            </th>
            <td className="w-[30%] max-w-0">
              <span className="flex min-w-0 flex-col leading-[1.4]">
                <span className="truncate">{c.email}</span>
                {c.phone ? <span className="text-[13px] text-ink-muted">{c.phone}</span> : null}
              </span>
            </td>
            <td className={cn("whitespace-nowrap", c.paidOrders === 0 && "text-ink-muted")}>{c.paidOrders > 0 ? c.paidOrders : plural(c.attempts, "essai")}</td>
            <td className="whitespace-nowrap">{dates.shortDay(c.lastPaidAt ?? c.createdAt)}</td>
            <td className={cn("text-right font-semibold whitespace-nowrap tabular-nums", c.totalSpent === 0 && "font-normal text-ink-muted")}>{formatMoneyShort(c.totalSpent, store.currency)}</td>
            <td className="w-px">
              <WhatsAppLink customer={c} storeName={store.name} />
            </td>
          </DataRow>
        );
      })}
    </DataTable>
  );
}

function Initials({ customer: c }: { customer: CustomerRow }) {
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold", c.paidOrders > 0 ? "bg-tint text-brand" : "bg-subtle text-ink-soft")}>
      {initials(c.name || c.email)}
    </span>
  );
}

/** Message déjà écrit : un merci pour un acheteur, un coup de main pour un paiement qui n'est pas passé. */
function WhatsAppLink({ customer: c, storeName }: { customer: CustomerRow; storeName: string }) {
  const digits = c.phone?.replace(/\D/g, "");
  if (!digits) return null;
  const hello = `Bonjour${c.name ? ` ${c.name.split(" ")[0]}` : ""}`;
  const message =
    c.paidOrders > 0 ? `${hello}, merci pour votre achat sur ${storeName}\u00a0!` : `${hello}, votre paiement sur ${storeName} n'est pas passé. Puis-je vous aider à réessayer ?`;
  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Écrire à ${c.name ?? c.email} sur WhatsApp`}
      title="Écrire sur WhatsApp"
      className={iconButtonClasses("z-1 size-11 border-transparent bg-transparent text-[#128C4B] hover:bg-[#25D366]/12")}
    >
      <MessageCircle aria-hidden strokeWidth={2} />
    </a>
  );
}

function CustomersSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="h-12 rounded-full border border-line-strong bg-white lg:hidden" />
      <div className="flex justify-between gap-2 lg:hidden">
        <div className="h-10 w-[126px] rounded-full border border-line-strong bg-white" />
        <div className="h-10 w-[114px] rounded-full border border-line-strong bg-white" />
      </div>
      <SkeletonCard className="h-[460px]" />
    </div>
  );
}
