import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Download, MessageCircle, Search, Users } from "lucide-react";
import { Flag } from "@/components/storefront/flag";
import { cn } from "@/lib/cn";
import { CUSTOMER_SORTS, CUSTOMERS_PER_PAGE, listCustomers, type CustomerRow, type CustomerSort } from "@/lib/customers";
import { timeZoneFor } from "@/lib/dashboard";
import { formatMoney } from "@/lib/format";
import { initials } from "@/lib/slug";
import { getMyStore, type MyStore } from "@/lib/store";

export const metadata: Metadata = { title: "Clients" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default function CustomersPage(props: PageProps<"/dashboard/clients">) {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 py-5 sm:px-6 lg:gap-5 lg:px-8 lg:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Clients</h1>
        <a
          href="/dashboard/clients/export"
          className="pressable flex h-10 items-center gap-2 rounded-field border border-line-strong bg-white px-3 text-sm font-semibold hover:bg-sidebar"
        >
          <Download aria-hidden className="size-4" strokeWidth={2} />
          <span className="hidden sm:inline">Exporter (CSV)</span>
          <span className="sm:hidden">CSV</span>
        </a>
      </div>
      <Suspense fallback={<div aria-hidden className="h-[420px] rounded-card bg-subtle" />}>
        <Customers {...props} />
      </Suspense>
    </div>
  );
}

async function Customers({ searchParams }: PageProps<"/dashboard/clients">) {
  const [store, sp] = await Promise.all([getMyStore(), searchParams]);
  if (!store) return null;
  const q = str(sp.q).slice(0, 80);
  const onlyBuyers = str(sp.vue) !== "tous";
  const sort = (CUSTOMER_SORTS.some((s) => s.key === sp.tri) ? sp.tri : "recent") as CustomerSort;
  const page = Math.max(1, Math.min(1000, Number(str(sp.page)) || 1));

  const [{ rows, total }, all] = await Promise.all([
    listCustomers(store, { q, onlyBuyers, sort, page }),
    listCustomers(store, { q: "", onlyBuyers: false, sort: "recent", page: 1, limit: 1 }),
  ]);
  const pages = Math.max(1, Math.ceil(total / CUSTOMERS_PER_PAGE));
  const tz = timeZoneFor(store.country);
  const href = (p: { vue?: "acheteurs" | "tous"; tri?: CustomerSort; page?: number }) => {
    const params = new URLSearchParams();
    const vue = p.vue ?? (onlyBuyers ? "acheteurs" : "tous");
    if (vue === "tous") params.set("vue", "tous");
    const tri = p.tri ?? sort;
    if (tri !== "recent") params.set("tri", tri);
    if (q) params.set("q", q);
    if (p.page && p.page > 1) params.set("page", String(p.page));
    const qs = params.toString();
    return `/dashboard/clients${qs ? `?${qs}` : ""}`;
  };

  if (all.total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-tint text-brand">
          <Users aria-hidden className="size-6" strokeWidth={1.8} />
        </span>
        <strong className="text-base font-semibold">Pas encore de client</strong>
        <p className="max-w-[360px] text-sm text-ink-muted">
          Chaque personne qui passe par votre page de paiement apparaîtra ici, avec ses achats et son contact.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {(["acheteurs", "tous"] as const).map((v) => {
          const active = (v === "tous") === !onlyBuyers;
          return (
            <Link
              key={v}
              href={href({ vue: v, page: 1 })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "pressable flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold",
                active ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink-soft hover:bg-sidebar",
              )}
            >
              {v === "acheteurs" ? "Acheteurs" : "Tous les contacts"}
            </Link>
          );
        })}
        <span className="mx-1 hidden h-5 w-px bg-line-strong sm:block" />
        <div className="-mx-4 flex w-full gap-2 overflow-x-auto px-4 sm:mx-0 sm:w-auto sm:px-0">
          {CUSTOMER_SORTS.map((s) => (
            <Link
              key={s.key}
              href={href({ tri: s.key, page: 1 })}
              className={cn(
                "flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-medium",
                s.key === sort ? "bg-tint font-semibold text-brand" : "text-ink-muted hover:text-ink",
              )}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      <form action="/dashboard/clients" className="relative">
        {!onlyBuyers ? <input type="hidden" name="vue" value="tous" /> : null}
        {sort !== "recent" ? <input type="hidden" name="tri" value={sort} /> : null}
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nom, e-mail ou téléphone"
          aria-label="Rechercher un client"
          className="h-11 w-full rounded-field border border-line-strong bg-white pr-3 pl-10 text-base placeholder:text-ink-muted focus:border-brand focus:outline-none"
        />
      </form>

      {rows.length === 0 ? (
        <div className="rounded-panel border border-dashed border-line-strong px-6 py-10 text-center text-sm text-ink-muted">
          {onlyBuyers && !q ? (
            <>
              Pas encore d&apos;acheteur.{" "}
              <Link href={href({ vue: "tous" })} className="font-semibold text-brand-2">
                Voir tous les contacts
              </Link>
            </>
          ) : (
            "Aucun client ne correspond."
          )}
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line-strong">
          {rows.map((c) => (
            <CustomerItem key={c.id} c={c} store={store} tz={tz} />
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          <PageLink href={page > 1 ? href({ page: page - 1 }) : null}>
            <ChevronLeft aria-hidden className="size-4" /> Précédent
          </PageLink>
          <span className="text-ink-muted tabular-nums">
            Page {page} sur {pages}
          </span>
          <PageLink href={page < pages ? href({ page: page + 1 }) : null}>
            Suivant <ChevronRight aria-hidden className="size-4" />
          </PageLink>
        </nav>
      ) : null}
    </>
  );
}

function CustomerItem({ c, store, tz }: { c: CustomerRow; store: MyStore; tz: string }) {
  const digits = c.phone?.replace(/\D/g, "") ?? "";
  const first = c.name?.split(" ")[0] ?? "";
  const last = c.lastPaidAt ?? c.createdAt;
  const date = new Intl.DateTimeFormat("fr-FR", { timeZone: tz, day: "numeric", month: "short", year: "numeric" })
    .format(new Date(last))
    .replace(/ /g, " ");
  return (
    <li className="flex items-center gap-3 px-3 py-3">
      <Link href={`/dashboard/commandes?q=${encodeURIComponent(c.email)}`} className="pressable flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
            c.paidOrders > 0 ? "bg-tint text-brand" : "bg-subtle text-ink-soft",
          )}
        >
          {initials(c.name || c.email)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{c.name ?? c.email}</span>
            {c.country ? <Flag code={c.country} className="h-3 w-[18px]" /> : null}
          </span>
          <span className="truncate text-xs text-ink-muted">
            {c.email}
            {c.phone ? ` · ${c.phone}` : ""}
          </span>
          <span className="text-xs text-ink-muted">
            {c.paidOrders > 0
              ? `${c.paidOrders} achat${c.paidOrders > 1 ? "s" : ""} · dernier le ${date}`
              : `${c.attempts} tentative${c.attempts > 1 ? "s" : ""} sans paiement · ${date}`}
          </span>
        </span>
        <strong className={cn("shrink-0 text-sm font-bold tabular-nums", c.paidOrders === 0 && "text-ink-muted")}>
          {formatMoney(c.totalSpent, store.currency)}
        </strong>
      </Link>
      {digits ? (
        <a
          href={`https://wa.me/${digits}?text=${encodeURIComponent(`Bonjour ${first}, c'est ${store.name} !`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Écrire à ${c.name ?? c.email} sur WhatsApp`}
          title="WhatsApp"
          className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-[#1DA851] hover:bg-[#25D366]/10"
        >
          <MessageCircle aria-hidden className="size-5" strokeWidth={2} />
        </a>
      ) : null}
    </li>
  );
}

function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const cls = "flex h-10 items-center gap-1 rounded-field border border-line-strong px-3 font-semibold";
  return href ? (
    <Link href={href} className={cn(cls, "pressable bg-white hover:bg-sidebar")}>
      {children}
    </Link>
  ) : (
    <span className={cn(cls, "text-ink-muted opacity-50")} aria-disabled>
      {children}
    </span>
  );
}
