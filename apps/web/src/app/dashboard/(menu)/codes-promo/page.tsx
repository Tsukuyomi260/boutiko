import type { Metadata } from "next";
import { cache, Suspense, type ReactNode } from "react";
import { Tag } from "lucide-react";
import { Page, PageHeader } from "@/components/dashboard/page";
import { Badge } from "@/components/ui/badge";
import { DataRow, DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, SkeletonCard } from "@/components/ui/empty-state";
import { CopyButton } from "@/components/ui/share-buttons";
import { cn } from "@/lib/cn";
import { storeDates, timeZoneFor } from "@/lib/dates";
import { formatNumber, plural } from "@/lib/format";
import { checkoutUrl, storeUrl } from "@/lib/links";
import { promoLabel, type PromoType } from "@/lib/promos";
import { getMyStore, type MyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { NewPromo, type PromoFormProps } from "./new-promo";
import { DeletePromo, PromoSwitch, SharePromo } from "./promo-actions";

export const metadata: Metadata = { title: "Codes promo" };

export default function PromoCodesPage() {
  return (
    <Page>
      <PageHeader
        title="Codes promo"
        description="Des réductions à partager."
        actions={
          <Suspense fallback={null}>
            <NewPromoButton />
          </Suspense>
        }
      />
      <Suspense fallback={<PromosSkeleton />}>
        <Promos />
      </Suspense>
    </Page>
  );
}

type Row = {
  id: string;
  code: string;
  type: PromoType;
  value: number;
  max_uses: number | null;
  used_count: number;
  ends_at: string | null;
  active: boolean;
  product_id: string | null;
  products: { name: string; slug: string; status: string } | null;
};

type Promo = {
  id: string;
  code: string;
  /** « −10 % » */
  label: string;
  product: string;
  /** Message et lien à partager ; null si le code ne marche pas en ce moment. */
  share: { url: string; text: string } | null;
  used: number;
  max: number | null;
  /** « 31 déc. » ; null : sans fin. */
  lastDay: string | null;
  active: boolean;
  /** Le code ne peut plus servir, même actif. */
  over: "Expiré" | "Épuisé" | "Produit hors ligne" | null;
};

const HOUR = 60 * 60 * 1000;

/** Lue une seule fois pour la page et son bouton. */
const loadPromos = cache(async (): Promise<{ promos: Promo[]; form: PromoFormProps } | null> => {
  const store = await getMyStore();
  if (!store) return null;
  const supabase = await createClient();
  const [codes, products] = await Promise.all([
    supabase
      .from("promo_codes")
      .select("id, code, type, value, product_id, max_uses, used_count, ends_at, active, products(name, slug, status)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false }),
    supabase.from("products").select("id, name, price_amount").eq("store_id", store.id).neq("status", "archived").gt("price_amount", 0).order("created_at", { ascending: false }),
  ]);
  if (codes.error) throw codes.error;
  if (products.error) throw products.error;

  const timeZone = timeZoneFor(store.country);
  const dates = storeDates(timeZone);
  const rows = codes.data as unknown as Row[];
  return {
    promos: rows.map((row) => toPromo(row, store, dates.shortDay)),
    form: {
      products: products.data.map((p) => ({ id: p.id, name: p.name, price: Number(p.price_amount) })),
      currency: store.currency,
      timeZone,
      today: dates.key(Date.now()),
      taken: rows.map((row) => row.code),
    },
  };
});

function toPromo(row: Row, store: MyStore, day: (iso: string) => string): Promo {
  const product = row.product_id ? row.products : null;
  const label = promoLabel(row.type, Number(row.value), store.currency);
  const over =
    row.ends_at && Date.parse(row.ends_at) < Date.now()
      ? "Expiré"
      : row.max_uses != null && row.used_count >= row.max_uses
        ? "Épuisé"
        : product && product.status !== "published"
          ? "Produit hors ligne"
          : null;
  return {
    id: row.id,
    code: row.code,
    label,
    product: product?.name ?? "Tous les produits",
    share:
      row.active && !over
        ? { url: product ? checkoutUrl(store.slug, product.slug) : storeUrl(store.slug), text: `${label} sur ${product?.name ?? store.name} avec le code ${row.code} 👉` }
        : null,
    used: row.used_count,
    max: row.max_uses,
    // Une heure de moins : les premiers codes s'arrêtaient à minuit passé dans les pays en UTC+1.
    lastDay: row.ends_at ? day(new Date(Date.parse(row.ends_at) - HOUR).toISOString()) : null,
    active: row.active,
    over,
  };
}

async function NewPromoButton() {
  const data = await loadPromos();
  // Sans aucun code, le bouton est au milieu de la page.
  return data && data.promos.length > 0 ? <NewPromo inHeader {...data.form} /> : null;
}

async function Promos() {
  const data = await loadPromos();
  if (!data) return null;
  const { promos, form } = data;

  if (promos.length === 0) {
    return (
      <EmptyState icon={Tag} title="Pas encore de code promo" action={<NewPromo {...form} />}>
        Remerciez vos abonnés, lancez une offre de quelques jours, ou donnez un code à un partenaire.
      </EmptyState>
    );
  }

  return (
    <>
      <PromoCards promos={promos} />
      <PromoTable promos={promos} />
    </>
  );
}

/** Téléphone, tablette et petit ordinateur : une carte par code. */
function PromoCards({ promos }: { promos: Promo[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
      {promos.map((p) => (
        <li key={p.id} className="flex flex-col gap-3 rounded-card border border-line-strong bg-white px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <CodeButton code={p.code} />
            <Reduction promo={p} className="text-[23px]" />
          </div>
          <div className="flex flex-col px-0.5 leading-[1.45]">
            <span className="truncate text-[14.5px] font-medium">{p.product}</span>
            <span className="text-[13px] text-ink-muted">
              {p.max != null ? `${formatNumber(p.used)} sur ${plural(p.max, "utilisation")}` : p.used > 0 ? plural(p.used, "utilisation") : "Pas encore utilisé"}
              {p.lastDay ? <> · fin&nbsp;: {p.lastDay.toLowerCase()}</> : null}
            </span>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5">
            <State promo={p} />
            <div className="flex items-center gap-2">
              {p.share ? <SharePromo code={p.code} {...p.share} /> : null}
              <DeletePromo id={p.id} code={p.code} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const COLUMNS: Column[] = [
  { label: "Code" },
  { label: "Réduction" },
  { label: "Produit" },
  { label: "Utilisations" },
  { label: "Fin" },
  { label: "État" },
  { label: "Partager ou supprimer", hideLabel: true },
];

function PromoTable({ promos }: { promos: Promo[] }) {
  return (
    <div className="hidden rounded-[26px] border border-line-strong bg-white pt-3 pb-2 xl:block">
      <DataTable columns={COLUMNS}>
        {promos.map((p) => (
          <DataRow key={p.id}>
            <th scope="row" className="text-left font-normal">
              <div className="w-max max-w-[230px]">
                <CodeButton code={p.code} />
              </div>
            </th>
            <td>
              <Reduction promo={p} className="text-[17px]" />
            </td>
            <td className="w-[34%] max-w-0">
              <span className="line-clamp-2 leading-snug">{p.product}</span>
            </td>
            <td className="whitespace-nowrap tabular-nums">
              {formatNumber(p.used)}
              {p.max == null ? null : <span className="text-ink-muted"> sur {formatNumber(p.max)}</span>}
            </td>
            <td className={cn("whitespace-nowrap", !p.lastDay && "text-ink-muted")}>{p.lastDay ?? "Sans fin"}</td>
            <td>
              <State promo={p} />
            </td>
            <td className="w-px">
              <div className="flex items-center justify-end gap-2">
                {p.share ? <SharePromo iconOnly code={p.code} {...p.share} /> : null}
                <DeletePromo id={p.id} code={p.code} />
              </div>
            </td>
          </DataRow>
        ))}
      </DataTable>
    </div>
  );
}

function Reduction({ promo: p, className }: { promo: Promo; className: string }): ReactNode {
  return <strong className={cn("shrink-0 font-semibold tracking-[-0.02em] whitespace-nowrap tabular-nums", p.share ? "text-brand" : "text-ink-muted", className)}>{p.label}</strong>;
}

/** Interrupteur, ou la raison pour laquelle le code ne sert plus. */
function State({ promo: p }: { promo: Promo }) {
  return p.over ? <Badge>{p.over}</Badge> : <PromoSwitch id={p.id} code={p.code} active={p.active} />;
}

/** Le code, comme un coupon : un appui le copie. */
function CodeButton({ code }: { code: string }) {
  return (
    <CopyButton
      value={code}
      label={code}
      ariaLabel={`Copier le code ${code}`}
      copied="Code copié"
      size="sm"
      // Un code très long passe à la ligne.
      className="h-auto min-h-11 min-w-0 shrink rounded-[14px] border-[1.5px] border-dashed bg-canvas px-3.5 py-2 text-left text-[14.5px] leading-snug font-bold tracking-[0.03em] wrap-anywhere whitespace-normal [&_svg]:text-ink-muted"
    />
  );
}

function PromosSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-1">
      <SkeletonCard className="h-[186px] xl:h-[260px]" />
      <SkeletonCard className="h-[186px] xl:hidden" />
    </div>
  );
}
