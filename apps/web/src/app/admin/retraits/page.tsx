import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowUpFromLine, Check, ShieldAlert, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { Page, PageHeader } from "@/components/dashboard/page";
import { NetworkTile } from "@/components/storefront/network-logo";
import { PayoutStatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataRow, DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { PillNav } from "@/components/ui/pill-nav";
import { CopyButton } from "@/components/ui/share-buttons";
import { adminDates, listAdminPayouts, listAdminStores, OPEN_PAYOUTS, openPayouts, type AdminPayout, type AdminStore } from "@/lib/admin-data";
import { cn } from "@/lib/cn";
import type { StoreDates } from "@/lib/dates";
import { formatMoney, minorUnit, plural } from "@/lib/format";
import { findNetwork, payCountry } from "@/lib/payment-networks";
import type { PayoutAccount, PayoutStatus } from "@/lib/payouts";
import { groupDigits, withDial } from "@/lib/phone";
import { checkAccount, storesSharing, type AccountCheck } from "./checks";
import { PayoutActions } from "./payout-actions";

export const metadata: Metadata = { title: "Retraits" };

const PATH = "/admin/retraits";
const PER_PAGE = 25;

const VIEWS: { key: string; label: string; statuses: PayoutStatus[] | null }[] = [
  { key: "a-traiter", label: "À traiter", statuses: OPEN_PAYOUTS },
  { key: "envoyes", label: "Envoyés", statuses: ["paid"] },
  { key: "refuses", label: "Refusés", statuses: ["rejected"] },
  { key: "tous", label: "Tous", statuses: null },
];

export default function AdminPayoutsPage(props: PageProps<"/admin/retraits">) {
  return (
    <Page>
      <PageHeader title="Retraits" description="Vérifiez la demande, envoyez l'argent, notez la référence." bell={false} />
      <Suspense fallback={<PayoutsSkeleton />}>
        <Payouts {...props} />
      </Suspense>
      <LiveRefresh hidden seconds={60} />
    </Page>
  );
}

async function Payouts({ searchParams }: PageProps<"/admin/retraits">) {
  const [all, sp] = await Promise.all([listAdminPayouts(), searchParams]);
  const view = VIEWS.find((v) => v.key === sp.vue) ?? VIEWS[0];
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const rows = ({ statuses }: (typeof VIEWS)[number]) => (statuses ? all.filter((p) => statuses.includes(p.status)) : all);
  const href = (key: string, p = 1) => {
    const params = new URLSearchParams();
    if (key !== VIEWS[0].key) params.set("vue", key);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${PATH}${qs ? `?${qs}` : ""}`;
  };
  const shown = rows(view);

  return (
    <>
      <PillNav ariaLabel="Filtrer les retraits" items={VIEWS.map((v) => ({ href: href(v.key), label: v.label, active: v === view, count: rows(v).length }))} />
      {view === VIEWS[0] ? (
        <ToHandle payouts={openPayouts(all)} all={all} />
      ) : (
        <History payouts={shown.slice((page - 1) * PER_PAGE, page * PER_PAGE)}>
          <Pager page={page} pages={Math.ceil(shown.length / PER_PAGE)} href={(p) => href(view.key, p)} className="border-t border-line px-1.5 py-4 lg:px-[26px]" />
        </History>
      )}
    </>
  );
}

/* ——— À traiter ——— */

const GRID = "grid grid-cols-1 gap-3 lg:gap-4 xl:grid-cols-2";

async function ToHandle({ payouts, all }: { payouts: AdminPayout[]; all: AdminPayout[] }) {
  if (payouts.length === 0)
    return (
      <EmptyState icon={Check} title="Rien à traiter">
        Les prochaines demandes de retrait s&apos;afficheront ici.
      </EmptyState>
    );
  const stores = await getStores(payouts);
  const dates = adminDates();
  const groups = [
    { id: "a-envoyer", title: "À envoyer", note: "Faites le transfert depuis Money Fusion ou SasPay, puis notez sa référence ici.", items: payouts.filter((p) => p.status !== "requested") },
    { id: "a-verifier", title: "À vérifier", note: "Une demande validée ne peut plus être annulée par le vendeur.", items: payouts.filter((p) => p.status === "requested") },
  ];
  return groups.map(({ id, title, note, items }) =>
    items.length > 0 ? (
      <section key={id} aria-labelledby={id} className="flex flex-col gap-3 pt-1">
        <div className="px-1.5">
          <h2 id={id} className="text-lg font-semibold tracking-[-0.02em]">
            {title}
          </h2>
          <p className="text-sm text-pretty text-ink-muted">{note}</p>
        </div>
        <ul className={GRID}>
          {items.map((p) => (
            <li key={p.id}>
              <PayoutCard payout={p} check={checkAccount(p, all)} sharing={storesSharing(p, all)} store={stores.get(p.storeId)} dates={dates} />
            </li>
          ))}
        </ul>
      </section>
    ) : null,
  );
}

/** Chiffres des boutiques qui demandent un retrait. Ils aident à décider : sans eux, la page reste utile. */
async function getStores(payouts: AdminPayout[]): Promise<Map<string, AdminStore>> {
  const slugs = new Map(payouts.map((p) => [p.storeId, p.storeSlug]));
  const found = await Promise.all([...slugs].map(async ([id, slug]) => (await listAdminStores(slug).catch(() => [])).find((s) => s.id === id)));
  return new Map(found.flatMap((s) => (s ? [[s.id, s] as const] : [])));
}

type PayoutCardProps = { payout: AdminPayout; check: AccountCheck; sharing: string[]; store?: AdminStore; dates: StoreDates };

function PayoutCard({ payout: p, check, sharing, store, dates }: PayoutCardProps) {
  const network = findNetwork(p.account?.network);
  const amount = formatMoney(p.amount, p.currency);
  return (
    <Card as="article" className="flex h-full flex-col gap-4">
      <div className="flex items-start gap-3">
        <NetworkTile network={network} size={48} />
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.03em] whitespace-nowrap">{amount}</h3>
          <Link href={`/admin/boutiques?q=${p.storeSlug}`} className="-my-1.5 max-w-full truncate py-1.5 text-[15px] font-semibold text-brand hover:underline hover:underline-offset-4">
            {p.storeName}
          </Link>
          <p className="text-sm text-ink-muted">
            {dates.shortDay(p.createdAt)} à {dates.hour(p.createdAt)}
          </p>
        </div>
        <CopyButton value={String(p.amount / 10 ** minorUnit(p.currency))} ariaLabel={`Copier le montant : ${amount}`} copied="Montant copié" size="sm" compact className="px-3.5" />
      </div>

      {p.account ? <AccountBox account={p.account} networkName={network?.label ?? "Mobile Money"} /> : null}

      <ul className="flex flex-col gap-2.5">
        <AccountLine check={check} />
        {sharing.length > 0 ? (
          <Line icon={ShieldAlert} warning>
            Ce numéro sert aussi à {sharing.join(", ")}.
          </Line>
        ) : null}
        {store && store.status !== "active" ? (
          <Line icon={ShieldAlert} warning>
            Cette boutique est suspendue.
          </Line>
        ) : null}
        <Line icon={Store}>
          {store ? `${plural(store.sales, "vente")} depuis le ${dates.date(store.createdAt)}, solde` : "Solde"} restant de {formatMoney(p.available, p.currency)}.
        </Line>
      </ul>

      <PayoutActions id={p.id} approved={p.status !== "requested"} amount={amount} account={p.account ? `${p.account.holder}, ${withDial(p.account.phone, p.account.country)}` : "le compte du vendeur"} />
    </Card>
  );
}

/** Ce qu'il faut recopier pour faire le transfert. */
function AccountBox({ account, networkName }: { account: PayoutAccount; networkName: string }) {
  const { dial, name } = payCountry(account.country);
  return (
    <dl className="divide-y divide-line-strong rounded-[20px] bg-canvas px-4">
      <div className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <dt className="text-[13px] text-ink-muted">
            {networkName}, {name}
          </dt>
          <dd className="text-[17px] font-semibold tracking-[-0.01em] whitespace-nowrap">
            <span className="font-medium text-ink-muted">+{dial}</span> {groupDigits(account.phone)}
          </dd>
        </div>
        <CopyButton value={account.phone} ariaLabel="Copier le numéro, sans l'indicatif" copied="Numéro copié" size="sm" compact className="px-3.5" />
      </div>
      <div className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <dt className="text-[13px] text-ink-muted">Titulaire</dt>
          <dd className="text-[17px] font-semibold tracking-[-0.01em] text-pretty">{account.holder || "Non précisé"}</dd>
        </div>
      </div>
    </dl>
  );
}

function AccountLine({ check }: { check: AccountCheck }) {
  if (check.kind === "known")
    return (
      <Line icon={ShieldCheck}>
        {plural(check.times, "retrait")} déjà envoyé{check.times > 1 ? "s" : ""} sur ce numéro.
      </Line>
    );
  if (check.kind === "first") return <Line icon={ShieldCheck}>Premier retrait de cette boutique.</Line>;
  return (
    <Line icon={ShieldAlert} warning>
      Nouveau numéro&nbsp;: le dernier retrait est parti au {withDial(check.last.phone, check.last.country)}. Contactez le vendeur avant d&apos;envoyer.
    </Line>
  );
}

function Line({ icon: Icon, warning, children }: { icon: LucideIcon; warning?: boolean; children: ReactNode }) {
  return (
    <li className={cn("flex items-start gap-2.5 text-[14.5px] text-pretty", warning ? "rounded-[16px] bg-warning-bg px-3 py-2.5 font-medium text-warning" : "px-1 text-ink-soft")}>
      <Icon aria-hidden className={cn("mt-px size-[19px] shrink-0", !warning && "text-brand")} strokeWidth={1.9} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </li>
  );
}

/* ——— Historique ——— */

const COLUMNS: Column[] = [{ label: "Retrait" }, { label: "Boutique" }, { label: "Compte" }, { label: "Statut" }, { label: "Référence ou motif" }];

/** Référence de l'envoi, ou motif du refus. */
const noteOf = (p: AdminPayout) => (p.status === "rejected" ? p.rejectionReason : p.reference);
const phoneOf = (p: AdminPayout) => (p.account ? withDial(p.account.phone, p.account.country) : "Mobile Money");

function History({ payouts, children }: { payouts: AdminPayout[]; children: ReactNode }) {
  if (payouts.length === 0) return <EmptyState icon={ArrowUpFromLine} title="Aucun retrait ici" />;
  const dates = adminDates();
  const when = (p: AdminPayout) => `${dates.shortDay(p.paidAt ?? p.createdAt)}, ${dates.hour(p.paidAt ?? p.createdAt)}`;
  return (
    <Card as="section" aria-label="Historique des retraits" className="py-0 lg:px-0 lg:pt-3 lg:pb-0">
      {/* Téléphone */}
      <ul className="lg:hidden">
        {payouts.map((p) => (
          <li key={p.id} className="flex gap-3 border-t border-line py-3.5 first:border-0">
            <NetworkTile network={findNetwork(p.account?.network)} size={42} />
            <div className="flex min-w-0 flex-1 flex-col leading-[1.45]">
              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <strong className="text-base font-semibold tracking-[-0.01em]">{formatMoney(p.amount, p.currency)}</strong>
                <PayoutStatusBadge status={p.status} />
              </span>
              <span className="truncate text-sm font-medium">{p.storeName}</span>
              <span className="text-sm text-ink-muted">
                {phoneOf(p)}
                {p.account?.holder ? <>, {p.account.holder}</> : null}
              </span>
              <span className="text-sm text-ink-muted">{when(p)}</span>
              {noteOf(p) ? <span className={cn("text-sm wrap-anywhere", p.status === "rejected" ? "text-danger" : "text-ink-soft")}>{noteOf(p)}</span> : null}
            </div>
          </li>
        ))}
      </ul>

      {/* Ordinateur */}
      <DataTable columns={COLUMNS} className="hidden pb-2 lg:block">
        {payouts.map((p) => (
          <DataRow key={p.id}>
            <th scope="row" className="text-left font-normal whitespace-nowrap">
              <span className="flex items-center gap-3">
                <NetworkTile network={findNetwork(p.account?.network)} size={38} />
                <span className="flex flex-col leading-[1.4]">
                  <span className="font-semibold tabular-nums">{formatMoney(p.amount, p.currency)}</span>
                  <span className="text-[13px] text-ink-muted">{when(p)}</span>
                </span>
              </span>
            </th>
            <td className="w-1/4 max-w-0">
              <span className="flex flex-col leading-[1.4]">
                <span className="truncate font-medium">{p.storeName}</span>
                <span className="truncate text-[13px] text-ink-muted">{p.ownerEmail}</span>
              </span>
            </td>
            <td className="whitespace-nowrap">
              <span className="flex flex-col leading-[1.4]">
                <span>{phoneOf(p)}</span>
                <span className="text-[13px] text-ink-muted">{p.account?.holder}</span>
              </span>
            </td>
            <td>
              <PayoutStatusBadge status={p.status} />
            </td>
            <td className="w-1/4 max-w-0">
              <span className="line-clamp-2 text-[13.5px] leading-[1.4] wrap-anywhere text-ink-soft">{noteOf(p)}</span>
            </td>
          </DataRow>
        ))}
      </DataTable>
      {children}
    </Card>
  );
}

function PayoutsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="flex gap-1.5 overflow-hidden">
        {[112, 106, 100, 78].map((w) => (
          <div key={w} className="h-10 shrink-0 rounded-full border border-line-strong bg-white" style={{ width: w }} />
        ))}
      </div>
      <div className="h-[58px]" />
      <div className={GRID}>
        <SkeletonCard className="h-[400px]" />
        <SkeletonCard className="h-[400px]" />
      </div>
    </div>
  );
}
