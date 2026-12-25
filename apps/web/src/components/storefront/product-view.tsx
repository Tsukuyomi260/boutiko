import {
  CalendarCheck,
  ChevronRight,
  Download,
  FileText,
  PlayCircle,
  ShieldCheck,
  UserRoundCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StoreAvatar } from "@/components/store/store-avatar";
import type { BuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { formatBytes, formatDuration, isEmptyRichText, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import type { ProductOutline } from "@/lib/storefront";
import { BuyButton } from "./buy-button";
import { NetworkRow } from "./network-logo";
import { fileIcon, StepNumber, StoreTile } from "./parts";
import { Price } from "./price";
import { VerifiedBadge } from "./verified-badge";

const TYPE_ICONS: Record<ProductType, LucideIcon> = { file: FileText, course: PlayCircle, service: CalendarCheck };

export type ViewStore = { name: string; logoUrl: string | null; accentColor: string; buyButtonStyle: BuyButtonStyle };

export type ViewProduct = {
  type: ProductType;
  name: string;
  summary: string | null;
  coverUrl: string | null;
  /** null : le vendeur n'a pas encore saisi de prix (aperçu). */
  base: number | null;
  promo: number | null;
  currency: string;
  /** HTML déjà nettoyé. */
  descriptionHtml: string;
  outline: ProductOutline;
};

type ProductViewProps = {
  store: ViewStore;
  product: ViewProduct;
  /** Adresse du paiement. Absente dans l'aperçu du vendeur : les boutons ne mènent nulle part. */
  buyHref?: string;
  storeHref?: string;
  coverClassName?: string;
};

/**
 * Page de vente d'un produit : la même dans la boutique publique et dans l'aperçu du vendeur.
 * Les tailles suivent la largeur du conteneur (`@…`), pas celle de l'écran : dans un cadre de
 * téléphone, elle s'affiche comme sur un téléphone.
 */
export function ProductView({ store, product, buyHref, storeHref, coverClassName }: ProductViewProps) {
  const Icon = TYPE_ICONS[product.type];
  const price = (size: "md" | "lg") =>
    product.base == null ? (
      <span aria-hidden className="h-8 w-36 rounded-full bg-black/6" />
    ) : (
      <Price base={product.base} promo={product.promo} currency={product.currency} size={size} discount={size === "lg"} className="justify-center" />
    );

  return (
    <div className="@container">
      <article className="mx-auto grid w-full max-w-[1128px] grid-cols-1 px-3.5 @4xl:grid-cols-[minmax(0,1fr)_400px] @4xl:gap-x-9 @4xl:px-6 @4xl:pt-2">
        <div className={cn("aspect-square w-full overflow-hidden rounded-card bg-[var(--store-tint)] motion-safe:animate-fade-in @4xl:col-start-1 @4xl:rounded-panel", coverClassName)}>
          {product.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.coverUrl} alt={product.name} fetchPriority="high" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-[var(--store)]">
              <Icon aria-hidden className="size-16 @max-xs:size-12" strokeWidth={1.3} />
            </span>
          )}
        </div>

        {/* Achat : sous l'image sur téléphone, colonne qui suit le défilement sur ordinateur. */}
        <div className="flex flex-col gap-6 pt-4 @4xl:sticky @4xl:top-6 @4xl:col-start-2 @4xl:row-span-6 @4xl:row-start-1 @4xl:self-start @4xl:rounded-panel @4xl:border @4xl:border-line-strong @4xl:bg-white @4xl:p-7">
          <div className="flex flex-col items-center gap-2.5 text-center">
            <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-black/4 pr-3 pl-2.5 text-[13px] font-semibold text-ink-soft @max-xs:h-[27px] @max-xs:text-[12.5px]">
              <Icon aria-hidden className="size-[15px]" strokeWidth={2} />
              {PRODUCT_TYPES[product.type].label}
            </span>
            <h1 className="w-full text-[28px] leading-[1.16] font-bold tracking-[-0.035em] text-balance break-words @max-xs:text-[21px] @4xl:text-[31px]">{product.name}</h1>
            {product.summary ? (
              <p className="w-full max-w-[420px] text-base leading-relaxed text-pretty break-words text-ink-soft @max-xs:text-[13.5px] @max-xs:leading-normal">{product.summary}</p>
            ) : null}
            {price("lg")}
            <Buy href={buyHref} anim={store.buyButtonStyle} className="mt-1.5 @max-xs:mt-0.5 @max-xs:h-[52px] @max-xs:text-[15.5px]" />
            <div role="img" aria-label="Paiement par Mobile Money : Orange, MTN, Moov, Airtel, M-Pesa, Mixx" className="pt-1.5">
              <NetworkRow size={34} className="gap-2" />
            </div>
          </div>

          <ul className="grid grid-cols-3 gap-2 rounded-card border border-line-strong bg-white px-2 py-4 @4xl:rounded-none @4xl:border-0 @4xl:border-t @4xl:px-0 @4xl:pt-6 @4xl:pb-0">
            <Trust icon={ShieldCheck} label="Paiement sécurisé" />
            <Trust icon={Zap} label={product.type === "file" ? "Téléchargement immédiat" : product.type === "course" ? "Accès immédiat" : "Instructions immédiates"} />
            <Trust icon={UserRoundCheck} label="Sans inscription" />
          </ul>
        </div>

        <Included type={product.type} outline={product.outline} />

        {isEmptyRichText(product.descriptionHtml) ? null : (
          <section aria-label="Description" data-part="description" className="pt-9 @4xl:col-start-1 @4xl:pt-11">
            <div className="rich-content" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
          </section>
        )}

        {/* Rappel en fin de lecture */}
        <section aria-label="Acheter" className="mt-9 flex flex-col items-center gap-3 rounded-panel bg-[var(--store-tint)] px-5 py-7 text-center @4xl:col-start-1 @4xl:mt-11 @4xl:py-9">
          <strong className="max-w-[460px] text-[19px] leading-snug font-semibold tracking-[-0.025em] text-balance break-words @max-xs:text-[17px]">{product.name}</strong>
          {price("md")}
          <Buy href={buyHref} anim={store.buyButtonStyle} className="mt-1 @lg:max-w-[340px]" />
        </section>

        <SellerRow store={store} href={storeHref} />
      </article>
    </div>
  );
}

function Buy({ href, anim, className }: { href?: string; anim: BuyButtonStyle; className?: string }) {
  // Tant qu'un de ces boutons est à l'écran, la barre d'achat du téléphone reste cachée (voir BuyBar).
  return (
    <div data-hide-buy-bar className="flex w-full justify-center">
      {href ? (
        <BuyButton href={href} anim={anim} className={className}>
          Acheter maintenant
        </BuyButton>
      ) : (
        <BuyButton type="button" anim={anim} className={className}>
          Acheter maintenant
        </BuyButton>
      )}
    </div>
  );
}

function Trust({ icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <li className="flex flex-col items-center gap-2 text-center">
      <StoreTile icon={icon} />
      <span className="max-w-[108px] text-[13px] leading-snug font-semibold text-balance text-ink-soft @max-xs:text-xs">{label}</span>
    </li>
  );
}

function SellerRow({ store, href }: { store: ViewStore; href?: string }) {
  const content = (
    <>
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={48} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] text-ink-muted">Vendu par</span>
        <span className="flex min-w-0 items-center gap-1.5">
          <strong className="truncate text-base font-semibold tracking-[-0.02em]">{store.name}</strong>
          <VerifiedBadge size={17} className="shrink-0" />
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={2} />
    </>
  );
  const cls = "mt-3 flex items-center gap-3.5 rounded-card border border-line-strong bg-white p-3.5 @4xl:col-start-1 @4xl:mt-4 @4xl:p-4";
  return href ? (
    <Link href={href} className={cn(cls, "pressable hover:border-field")}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}

/* ─── Ce que l'acheteur reçoit ─────────────────────────────────────────── */

/** Au-delà, la suite se déplie : la description ne doit pas être repoussée trop bas. */
const VISIBLE_ROWS = 6;

function Included({ type, outline }: { type: ProductType; outline: ProductOutline }) {
  if (type === "service")
    return (
      <Part title="Comment ça se passe">
        <ol className="flex flex-col gap-4">
          {["Vous payez en toute sécurité.", "Vous recevez aussitôt les instructions du vendeur.", "Vous convenez ensemble de la suite."].map((step, i) => (
            <li key={i} className="flex items-center gap-3.5 text-[15px] font-medium">
              <StepNumber n={i + 1} />
              {step}
            </li>
          ))}
        </ol>
      </Part>
    );

  if (type === "file") {
    if (outline.files.length === 0) return null;
    const total = outline.files.reduce((sum, f) => sum + Number(f.size || 0), 0);
    return (
      <Part
        title="Ce que vous recevez"
        note={
          <>
            <Download aria-hidden className="size-4 shrink-0" strokeWidth={2} />
            {outline.files.length > 1 ? `${outline.files.length} fichiers` : "1 fichier"}
            {total > 0 ? `, ${formatBytes(total)}` : ""}
          </>
        }
      >
        <Rows
          more={(n) => (n > 1 ? `Voir les ${n} autres fichiers` : "Voir l'autre fichier")}
          rows={outline.files.map((f, i) => (
            <li key={i} className="flex min-h-11 items-center gap-3.5">
              <StoreTile icon={fileIcon(f.mime)} />
              <span className="line-clamp-2 min-w-0 flex-1 text-[15px] font-medium wrap-anywhere">{f.name}</span>
              {f.size ? <span className="shrink-0 text-[13px] text-ink-muted">{formatBytes(Number(f.size))}</span> : null}
            </li>
          ))}
        />
      </Part>
    );
  }

  const lessons = outline.modules.flatMap((m) => m.lessons.map((lesson) => ({ ...lesson, module: m.title })));
  if (lessons.length === 0) return null;
  const seconds = lessons.reduce((sum, l) => sum + (l.duration ?? 0), 0);
  const showModules = outline.modules.length > 1;
  return (
    <Part
      title="Programme de la formation"
      note={
        <>
          <PlayCircle aria-hidden className="size-4 shrink-0" strokeWidth={2} />
          {lessons.length > 1 ? `${lessons.length} leçons` : "1 leçon"}
          {seconds > 0 ? `, ${formatDuration(seconds)}` : ""}
        </>
      }
    >
      <Rows
        more={(n) => (n > 1 ? `Voir les ${n} autres leçons` : "Voir l'autre leçon")}
        rows={lessons.map((l, i) => (
          <li key={i} className="flex flex-col gap-3">
            {showModules && l.module !== lessons[i - 1]?.module ? <span className="pt-1 text-sm font-semibold text-ink-muted">{l.module}</span> : null}
            <span className="flex min-h-9 items-center gap-3.5">
              <StepNumber n={i + 1} />
              <span className="min-w-0 flex-1 text-[15px] font-medium break-words">{l.title}</span>
              {l.preview ? <span className="shrink-0 rounded-full bg-accent px-2 text-xs leading-[22px] font-bold text-accent-ink">Aperçu</span> : null}
              {l.duration ? <span className="shrink-0 text-[13px] text-ink-muted">{formatDuration(l.duration)}</span> : null}
            </span>
          </li>
        ))}
      />
    </Part>
  );
}

function Part({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} data-part="included" className="mt-3 flex flex-col gap-4 rounded-card border border-line-strong bg-white p-[18px] @max-xs:p-4 @4xl:col-start-1 @4xl:mt-6 @4xl:rounded-panel @4xl:p-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold tracking-[-0.025em] @4xl:text-xl">{title}</h2>
        {note ? <span className="flex items-center gap-1.5 text-sm text-ink-muted">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Rows({ rows, more }: { rows: ReactNode[]; more: (n: number) => string }) {
  // Un seul élément en trop : autant l'afficher.
  const cut = rows.length > VISIBLE_ROWS + 1 ? VISIBLE_ROWS : rows.length;
  const rest = rows.slice(cut);
  return (
    <>
      <ul className="flex flex-col gap-3">{rows.slice(0, cut)}</ul>
      {rest.length > 0 ? (
        <details className="group -mt-1">
          <summary className="pressable flex h-11 cursor-pointer list-none items-center justify-center rounded-full bg-[var(--store-tint)] px-5 text-sm font-semibold text-ink group-open:hidden [&::-webkit-details-marker]:hidden">
            {more(rest.length)}
          </summary>
          <ul className="flex flex-col gap-3">{rest}</ul>
        </details>
      ) : null}
    </>
  );
}
