"use client";

import { useRef, useState, type ReactNode } from "react";
import { ExternalLink, Mail, Package } from "lucide-react";
import Link from "next/link";
import { StoreAvatar } from "@/components/store/store-avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { DataRow, DataTable, rowLink, type Column } from "@/components/ui/data-table";
import { Sheet } from "@/components/ui/sheet";
import type { AdminStore, StoreLook, StoreStatus } from "@/lib/admin-data";
import { cn } from "@/lib/cn";
import { formatMoney, formatMoneyShort, formatNumber, plural } from "@/lib/format";
import { displayUrl, storeUrl } from "@/lib/links";
import { setStoreStatus } from "../actions";
import { Confirm } from "../confirm";

export type StoreItem = AdminStore & StoreLook & { /** « 22 déc. » */ day: string };

const STATUS: Record<StoreStatus, { label: string; tone: "success" | "danger" | "neutral" }> = {
  active: { label: "Ouverte", tone: "success" },
  suspended: { label: "Suspendue", tone: "danger" },
  closed: { label: "Fermée", tone: "neutral" },
};

/** L'adresse, ou l'état quand la boutique ne s'ouvre plus. */
function Address({ store: s, className }: { store: StoreItem; className?: string }) {
  const active = s.status === "active";
  return <span className={cn("truncate text-[13px]", active ? "text-ink-muted" : "font-semibold text-danger", className)}>{active ? displayUrl(storeUrl(s.slug)) : STATUS[s.status].label}</span>;
}

const COLUMNS: Column[] = [
  { label: "Boutique" },
  { label: "Vendeur" },
  { label: "Créée" },
  { label: "Produits", right: true, className: "hidden xl:table-cell" },
  { label: "Ventes", right: true },
  { label: "Vendu", right: true },
  { label: "Solde", right: true },
];

/** Toutes les boutiques. En toucher une ouvre sa fiche, d'où on peut la suspendre. */
export function StoreList({ stores }: { stores: StoreItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [store, setStore] = useState<StoreItem>();

  function open(s: StoreItem) {
    setStore(s);
    dialog.current?.showModal();
  }

  return (
    <>
      {/* Téléphone */}
      <ul className="rounded-card border border-line-strong bg-white px-4 lg:hidden">
        {stores.map((s) => (
          <li key={s.id} className="border-t border-line first:border-0">
            <button type="button" onClick={() => open(s)} className="pressable flex min-h-[72px] w-full items-center gap-3 py-2.5 text-left">
              <StoreAvatar name={s.name} logoUrl={s.logoUrl} color={s.accentColor} size={44} />
              <span className="flex min-w-0 flex-1 flex-col leading-[1.4]">
                <span className="truncate text-[14.5px] font-semibold">{s.name}</span>
                <Address store={s} />
              </span>
              <span className="flex shrink-0 flex-col items-end leading-[1.4]">
                <strong className="text-[14.5px] font-semibold tabular-nums">{formatMoneyShort(s.revenue, s.currency)}</strong>
                <span className="text-[13px] text-ink-muted">{plural(s.sales, "vente")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {/* Ordinateur */}
      <DataTable columns={COLUMNS} className="hidden pb-2 lg:block">
        {stores.map((s) => (
          <DataRow key={s.id}>
            <th scope="row" className="w-[34%] max-w-0 text-left font-normal">
              <button type="button" onClick={() => open(s)} className={cn("flex w-full items-center gap-3 text-left", rowLink)}>
                <StoreAvatar name={s.name} logoUrl={s.logoUrl} color={s.accentColor} size={42} />
                <span className="flex min-w-0 flex-col leading-[1.4]">
                  <span className="truncate font-semibold">{s.name}</span>
                  <Address store={s} />
                </span>
              </button>
            </th>
            <td className="w-[26%] max-w-0">
              <span className="block truncate">{s.ownerEmail}</span>
            </td>
            <td className="whitespace-nowrap">{s.day}</td>
            <td className="hidden text-right tabular-nums xl:table-cell">{formatNumber(s.products)}</td>
            <td className="text-right tabular-nums">{formatNumber(s.sales)}</td>
            <td className={cn("text-right whitespace-nowrap tabular-nums", s.revenue > 0 ? "font-semibold" : "text-ink-muted")}>{formatMoneyShort(s.revenue, s.currency)}</td>
            <td className={cn("text-right whitespace-nowrap tabular-nums", s.balance === 0 && "text-ink-muted")}>{formatMoneyShort(s.balance, s.currency)}</td>
          </DataRow>
        ))}
      </DataTable>

      {/* Vidée en se fermant : rouverte, elle ne doit pas reprendre à la question d'avant. */}
      <Sheet ref={dialog} title={store?.name ?? "Boutique"} description={store ? displayUrl(storeUrl(store.slug)) : undefined} onClose={() => setStore(undefined)}>
        {store ? <StoreCard store={store} onDone={() => dialog.current?.close()} /> : null}
      </Sheet>
    </>
  );
}

function StoreCard({ store: s, onDone }: { store: StoreItem; onDone: () => void }) {
  const [asking, setAsking] = useState(false);
  const active = s.status === "active";
  const { label, tone } = STATUS[s.status];
  return (
    <>
      <div className="flex items-center gap-4">
        <StoreAvatar name={s.name} logoUrl={s.logoUrl} color={s.accentColor} size={64} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <Badge tone={tone}>{label}</Badge>
          <span className="text-sm text-ink-muted">Créée le {s.day}</span>
        </div>
      </div>

      <dl className="divide-y divide-line-strong rounded-[20px] bg-canvas px-4">
        <Row label="Ventes">{formatNumber(s.sales)}</Row>
        <Row label="Vendu">{formatMoney(s.revenue, s.currency)}</Row>
        <Row label="Commissions de Boutiko">{formatMoney(s.commission, s.currency)}</Row>
        <Row label="Solde du vendeur">{formatMoney(s.balance, s.currency)}</Row>
      </dl>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {active ? (
          <a href={storeUrl(s.slug)} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary" })}>
            Ouvrir la boutique
            <ExternalLink aria-hidden strokeWidth={2} />
          </a>
        ) : null}
        <Link href={`/admin/produits?boutique=${s.id}&vue=tous`} className={buttonClasses({ variant: "secondary", className: active ? "" : "sm:col-span-2" })}>
          <Package aria-hidden strokeWidth={2} />
          Voir ses produits
        </Link>
        {s.ownerEmail ? (
          <a href={`mailto:${s.ownerEmail}`} className={buttonClasses({ variant: "secondary", className: "min-w-0 sm:col-span-2" })}>
            <Mail aria-hidden strokeWidth={2} />
            <span className="truncate">{s.ownerEmail}</span>
          </a>
        ) : null}
      </div>

      {s.status === "closed" ? null : asking ? (
        <Confirm
          danger={active}
          yes={active ? "Suspendre la boutique" : "Rouvrir la boutique"}
          no={active ? "La laisser ouverte" : "Annuler"}
          action={() => setStoreStatus(s.id, s.slug, active ? "suspended" : "active")}
          onDone={onDone}
          onCancel={() => setAsking(false)}
        >
          {active
            ? "Elle ne s'ouvrira plus, même pour ses anciens acheteurs. Les paiements et les retraits seront bloqués. Le vendeur n'est pas prévenu\u00a0: pensez à lui écrire."
            : "Elle s'ouvrira de nouveau, avec ses produits. Les paiements et les retraits reprendront."}
        </Confirm>
      ) : (
        <Button variant={active ? "ghost" : "primary"} onClick={() => setAsking(true)} className={cn(active && "bg-danger-bg text-danger hover:bg-danger-bg hover:text-danger-hover")}>
          {active ? "Suspendre la boutique" : "Rouvrir la boutique"}
        </Button>
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-3">
      <dt className="text-[14.5px] text-ink-muted">{label}</dt>
      <dd className="text-[15px] font-semibold whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
