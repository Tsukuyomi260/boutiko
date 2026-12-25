import { ChevronRight, CalendarCheck, FileText, PlayCircle, Plus, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { StoreAvatar } from "@/components/store/store-avatar";
import { Amount } from "@/components/ui/amount";
import { Picture } from "@/components/ui/picture";
import type { BuyButtonStyle } from "@/lib/buy-button";
import { cn } from "@/lib/cn";
import { formatMoneyShort, plural } from "@/lib/format";
import type { CoverLook } from "@/lib/image-info";
import { COVER_SIZES, LARGE_WIDTHS } from "@/lib/picture";
import { discountPercent, fileKind, fileTitle, formatBytes, formatDuration, inFileOrder, isEmptyRichText, type ProductType } from "@/lib/products";
import type { Reviews } from "@/lib/reviews";
import { isCaps } from "@/lib/rich-text";
import type { ProductOutline } from "@/lib/storefront";
import { BuyButton } from "./buy-button";
import { NetworkRow } from "./network-logo";
import { FileTile, Rows, StepNumber } from "./parts";
import { Price } from "./price";
import { ProductCover } from "./product-card";
import { RatingLink, ReviewsBlock } from "./reviews";
import { SoftLinks } from "./soft-links";
import { StoreHeader } from "./store-header";
import { VerifiedBadge } from "./verified-badge";

const TYPE_ICONS: Record<ProductType, LucideIcon> = { file: FileText, course: PlayCircle, service: CalendarCheck };

export type ViewStore = { name: string; logoUrl: string | null; accentColor: string; buyButtonStyle: BuyButtonStyle };

export type ViewProduct = {
  type: ProductType;
  name: string;
  summary: string | null;
  coverUrl: string | null;
  /** Teinte et image floue de la couverture. Sans elles, l'en-tête reste clair. */
  look: Partial<CoverLook> | null;
  /** null : le vendeur n'a pas encore saisi de prix (aperçu). */
  base: number | null;
  promo: number | null;
  currency: string;
  /** HTML nettoyé et mis en page (lib/rich-text.ts). */
  descriptionHtml: string;
  outline: ProductOutline;
};

type ProductViewProps = {
  store: ViewStore;
  product: ViewProduct;
  /** Adresse du paiement. Absente dans l'aperçu du vendeur : les boutons ne mènent nulle part. */
  buyHref?: string;
  storeHref?: string;
  /** Avis des acheteurs. Absents dans l'aperçu du vendeur. */
  reviews?: Reviews;
  coverClassName?: string;
};

/**
 * Page de vente d'un produit, en-tête compris : la même dans la boutique publique et dans l'aperçu
 * du vendeur. Les tailles suivent la largeur du conteneur (`@…`), pas celle de l'écran : dans un
 * cadre de téléphone, elle s'affiche comme sur un téléphone.
 */
export function ProductView({ store, product, buyHref, storeHref, reviews, coverClassName }: ProductViewProps) {
  const rated = reviews && reviews.count > 0 ? reviews : null;
  const { tone } = product.look ?? {};
  const buy = <Buy href={buyHref} anim={store.buyButtonStyle} free={(product.promo ?? product.base) === 0} />;

  return (
    <div className="@container" style={tone ? ({ "--tone": tone } as CSSProperties) : undefined}>
      <StoreHeader store={store} href={storeHref} tinted={Boolean(tone)} />
      <article className="mx-auto grid w-full max-w-[1128px] grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_408px] @4xl:gap-x-11 @4xl:px-6">
        <Cover product={product} className={coverClassName} />

        {/* Achat : sous l'image sur téléphone, colonne qui suit le défilement sur ordinateur. */}
        <div className="flex flex-col px-5 pt-5 @max-xs:px-4 @max-xs:pt-4 @4xl:sticky @4xl:top-6 @4xl:col-start-2 @4xl:row-span-9 @4xl:row-start-1 @4xl:self-start @4xl:rounded-panel @4xl:border @4xl:border-line-strong @4xl:bg-white @4xl:p-8">
          <p className="text-[13px] font-semibold text-ink-muted @max-xs:text-xs">{essentials(product)}</p>
          <h1 className={cn("mt-2 font-bold text-balance break-words", titleSize(product.name))}>{product.name}</h1>
          {rated ? <RatingLink rating={rated} className="mt-1 -mb-1 -ml-2 self-start" /> : null}
          {product.summary ? <p className="mt-3 text-base leading-[1.6] text-pretty break-words text-ink-soft @max-xs:text-[13.5px]">{product.summary}</p> : null}
          {product.base == null ? (
            <span aria-hidden className="mt-5 h-9 w-40 rounded-full bg-black/6" />
          ) : (
            <Price base={product.base} promo={product.promo} currency={product.currency} size="lg" className="mt-5" />
          )}
          <div className="mt-5 flex">{buy}</div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-[13px] text-ink-muted @max-xs:hidden">Payez avec</span>
            <NetworkRow size={29} />
          </div>
          <dl className="mt-6 grid grid-cols-3 border-y border-black/8">
            <Fact label="Accès">Immédiat</Fact>
            <Fact label="Paiement">Unique</Fact>
            <Fact label="Inscription">Aucune</Fact>
          </dl>
        </div>

        {isEmptyRichText(product.descriptionHtml) ? null : (
          <section aria-label="Description" data-part="description" className="px-5 pt-11 @max-xs:px-4 @4xl:col-start-1 @4xl:px-0 @4xl:pt-14">
            <SoftLinks>
              <div className="rich-content" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
            </SoftLinks>
          </section>
        )}

        <Included type={product.type} outline={product.outline} />

        {rated ? (
          <Section
            id="avis"
            title="Avis des acheteurs"
            note={
              <>
                <ShieldCheck aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                Achats vérifiés
              </>
            }
          >
            <ReviewsBlock reviews={rated} storeName={store.name} />
          </Section>
        ) : null}

        {product.base == null ? null : <Offer product={product} base={product.base} buy={buy} />}

        <Questions product={product} />
        <SellerRow store={store} href={storeHref} />
      </article>
    </div>
  );
}

/** Pleine largeur sur téléphone, collée à l'en-tête ; grande carte arrondie sur ordinateur. */
function Cover({ product, className }: { product: ViewProduct; className?: string }) {
  const { coverUrl, look } = product;
  const Icon = TYPE_ICONS[product.type];
  if (!coverUrl)
    return (
      <div className={cn("mx-3.5 flex aspect-square items-center justify-center rounded-card bg-[var(--store-tint)] text-[var(--store)] @4xl:col-start-1 @4xl:mx-0 @4xl:rounded-panel", className)}>
        <Icon aria-hidden className="size-16 @max-xs:size-12" strokeWidth={1.3} />
      </div>
    );
  return (
    <div
      className={cn("aspect-square w-full overflow-hidden rounded-b-[28px] bg-black/4 bg-cover bg-center @4xl:col-start-1 @4xl:rounded-panel", className)}
      // En attendant l'image : elle-même, minuscule et floue.
      style={{ backgroundColor: look?.tone, backgroundImage: look?.blur ? `url(${look.blur})` : undefined }}
    >
      <Picture src={coverUrl} alt={product.name} widths={LARGE_WIDTHS} sizes={COVER_SIZES} eager className="size-full object-cover" />
    </div>
  );
}

/** Un nom court s'affiche en très grand ; long, surtout en majuscules, il se calme. */
function titleSize(name: string): string {
  if (isCaps(name) && name.length > 30) return "text-[25px] leading-[1.17] tracking-[-0.022em] @max-xs:text-[19px] @4xl:text-[28px]";
  if (name.length > 64) return "text-[26px] leading-[1.14] tracking-[-0.036em] @max-xs:text-[20px] @4xl:text-[30px]";
  return "text-[31px] leading-[1.08] tracking-[-0.042em] @max-xs:text-[23px] @4xl:text-[36px]";
}

/** « PDF · 2,9 Mo · Téléchargement immédiat » : ce qu'on achète, en une ligne. */
function essentials({ type, outline }: ViewProduct): string {
  const line = (...parts: (string | null)[]) => parts.filter(Boolean).join("\u00a0· ");
  if (type === "service") return line("Service", "Instructions immédiates");
  if (type === "course") {
    const lessons = outline.modules.flatMap((m) => m.lessons);
    const seconds = lessons.reduce((sum, l) => sum + (l.duration ?? 0), 0);
    return line("Formation", lessons.length > 0 ? plural(lessons.length, "leçon") : null, seconds > 0 ? formatDuration(seconds) : null, "Accès immédiat");
  }
  const { files } = outline;
  const bytes = files.reduce((sum, f) => sum + Number(f.size || 0), 0);
  const what = files.length > 1 ? `${files.length} fichiers` : files.length === 1 ? (fileKind(files[0].name, files[0].mime) ?? "1 fichier") : "Fichier";
  return line(what, bytes > 0 ? formatBytes(bytes) : null, "Téléchargement immédiat");
}

function Buy({ href, anim, free }: { href?: string; anim: BuyButtonStyle; free: boolean }) {
  const label = free ? "Recevoir gratuitement" : "Acheter maintenant";
  const size = "h-[58px] w-full px-6 text-[17px] @max-xs:h-[52px] @max-xs:text-[15.5px]";
  // Tant qu'un de ces boutons est à l'écran, la barre d'achat du téléphone reste cachée (voir BuyBar).
  return (
    <div data-hide-buy-bar className="flex w-full">
      {href ? (
        <BuyButton href={href} anim={anim} size={size}>
          {label}
        </BuyButton>
      ) : (
        <BuyButton type="button" anim={anim} size={size}>
          {label}
        </BuyButton>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-black/8 py-3.5 not-first:border-l not-first:pl-4 @max-xs:not-first:pl-3">
      <dt className="text-[13px] text-ink-muted @max-xs:text-[11px]">{label}</dt>
      <dd className="text-[15.5px] font-semibold tracking-[-0.022em] @max-xs:text-[13px]">{children}</dd>
    </div>
  );
}

/** Loin de l'écran, une partie de la page n'est pas calculée : le haut s'affiche plus tôt. */
const LATER = "[contain-intrinsic-size:auto_480px] [content-visibility:auto]";

type SectionProps = { title: string; note?: ReactNode; children: ReactNode; id?: string; "data-part"?: string };

/** Partie de la page : un grand titre, une précision à droite, un contenu. */
function Section({ title, note, children, ...props }: SectionProps) {
  return (
    <section aria-label={title} className={cn(LATER, "flex flex-col gap-5 px-5 pt-14 @max-xs:px-4 @max-xs:pt-10 @4xl:col-start-1 @4xl:px-0 @4xl:pt-[72px]")} {...props}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
        <h2 className="text-[26px] leading-[1.15] font-bold tracking-[-0.038em] @max-xs:text-xl @4xl:text-[30px]">{title}</h2>
        {note ? <span className="flex items-center gap-1.5 text-[14.5px] text-ink-muted">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}

const CARD = "rounded-card border border-line-strong bg-white";

/* ─── Ce que l'acheteur reçoit ─────────────────────────────────────────── */

const SERVICE_STEPS = ["Vous payez en toute sécurité.", "Vous recevez aussitôt les instructions du vendeur.", "Vous convenez ensemble de la suite."];

function Included({ type, outline }: { type: ProductType; outline: ProductOutline }) {
  if (type === "service")
    return (
      <Section data-part="included" title="Comment ça se passe">
        <ol className={cn(CARD, "flex flex-col gap-4 p-[18px]")}>
          {SERVICE_STEPS.map((step, i) => (
            <li key={i} className="flex items-center gap-3.5 text-[15.5px] font-medium">
              <StepNumber n={i + 1} />
              {step}
            </li>
          ))}
        </ol>
      </Section>
    );

  if (type === "file") {
    const files = inFileOrder(outline.files, (f) => f.name);
    if (files.length === 0) return null;
    return (
      <Section data-part="included" title="Ce que vous recevez" note={files.length > 1 ? `${files.length} fichiers` : undefined}>
        <div className={cn(CARD, "p-[18px] @max-xs:p-3.5")}>
          <Rows
            className="gap-4"
            more={(n) => (n > 1 ? `Voir les ${n} autres fichiers` : "Voir l'autre fichier")}
            rows={files.map((f, i) => (
              <li key={i} className="flex items-center gap-3.5">
                <FileTile name={f.name} mime={f.mime} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="line-clamp-2 text-[15.5px] leading-snug font-semibold tracking-[-0.012em] wrap-anywhere">{fileTitle(f.name)}</span>
                  {f.size ? <span className="text-[13.5px] text-ink-muted">{formatBytes(Number(f.size))}</span> : null}
                </span>
              </li>
            ))}
          />
        </div>
      </Section>
    );
  }

  const lessons = outline.modules.flatMap((m) => m.lessons.map((lesson) => ({ ...lesson, module: m.title })));
  if (lessons.length === 0) return null;
  const seconds = lessons.reduce((sum, l) => sum + (l.duration ?? 0), 0);
  const showModules = outline.modules.length > 1;
  return (
    <Section data-part="included" title="Le programme" note={[plural(lessons.length, "leçon"), seconds > 0 ? formatDuration(seconds) : ""].filter(Boolean).join("\u00a0· ")}>
      <div className={cn(CARD, "p-[18px] @max-xs:p-3.5")}>
        <Rows
          more={(n) => (n > 1 ? `Voir les ${n} autres leçons` : "Voir l'autre leçon")}
          rows={lessons.map((l, i) => (
            <li key={i} className="flex flex-col gap-3">
              {showModules && l.module !== lessons[i - 1]?.module ? <span className="pt-1 text-sm font-semibold text-ink-muted">{l.module}</span> : null}
              <span className="flex min-h-9 items-center gap-3.5">
                <StepNumber n={i + 1} />
                <span className="min-w-0 flex-1 text-[15.5px] leading-snug font-medium break-words">{l.title}</span>
                {l.preview ? <span className="shrink-0 rounded-full bg-accent px-2 text-xs leading-[22px] font-bold text-accent-ink">Aperçu</span> : null}
                {l.duration ? <span className="shrink-0 text-[13.5px] text-ink-muted">{formatDuration(l.duration)}</span> : null}
              </span>
            </li>
          ))}
        />
      </div>
    </Section>
  );
}

/* ─── Fin de lecture : l'offre, les questions, le vendeur ──────────────── */

/** Le calcul du prix, noir sur blanc, et le bouton. Rien que les prix saisis par le vendeur. */
function Offer({ product, base, buy }: { product: ViewProduct; base: number; buy: ReactNode }) {
  const { currency } = product;
  const promo = product.promo != null && product.promo < base ? product.promo : null;
  const due = promo ?? base;
  return (
    <section aria-label="Votre commande" className={cn(LATER, "px-5 pt-14 @max-xs:px-4 @max-xs:pt-10 @4xl:col-start-1 @4xl:px-0 @4xl:pt-[72px]")}>
      <div className="flex flex-col rounded-panel border border-line-strong bg-white p-5 @max-xs:p-3.5 @4xl:p-8">
        <div className="flex items-center gap-4">
          <ProductCover type={product.type} url={product.coverUrl} thumb className="size-[76px] rounded-[20px] @max-xs:size-14 @max-xs:rounded-[16px]" iconClassName="size-7" />
          <strong className="line-clamp-3 min-w-0 text-[17px] leading-snug font-semibold tracking-[-0.022em] break-words @max-xs:text-sm @4xl:text-xl">{product.name}</strong>
        </div>
        <dl className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4 text-[15.5px] @max-xs:text-[13.5px]">
          {promo != null ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-soft">Prix normal</dt>
                <dd className="line-through">{formatMoneyShort(base, currency)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 font-semibold text-success">
                <dt>Réduction de {discountPercent(base, promo)}&nbsp;%</dt>
                <dd>−{formatMoneyShort(base - promo, currency)}</dd>
              </div>
            </>
          ) : null}
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-semibold">À payer</dt>
            <dd className="text-[28px] leading-tight font-bold tracking-[-0.042em] @max-xs:text-[21px]">{due ? <Amount value={due} currency={currency} /> : "Gratuit"}</dd>
          </div>
        </dl>
        <div className="mt-4 flex">{buy}</div>
      </div>
    </section>
  );
}

/** Formats qu'un téléphone ouvre sans installer d'application. */
const PHONE_KINDS = new Set(["PDF", "JPG", "JPEG", "PNG", "WEBP", "MP3", "MP4", "M4A", "Image", "Audio", "Vidéo"]);

/** Ce qui retient un acheteur. Rien que des réponses vraies pour toutes les boutiques. */
function questionsFor({ type, outline, base, promo }: ViewProduct): [string, string][] {
  const free = (promo ?? base) === 0;
  const content = type === "service" ? "les instructions du vendeur" : type === "course" ? "vos leçons" : outline.files.length > 1 ? "vos fichiers" : "votre fichier";
  const opensOnPhone = type === "course" || (outline.files.length > 0 && outline.files.every((f) => PHONE_KINDS.has(fileKind(f.name, f.mime) ?? "")));
  return [
    ...(free
      ? []
      : ([
          ["Comment payer\u00a0?", "Touchez «\u00a0Acheter maintenant\u00a0», choisissez votre opérateur Mobile Money et entrez votre numéro. Vous confirmez ensuite le paiement chez votre opérateur."],
          ["Est-ce sécurisé\u00a0?", "Oui. Rien n'est débité sans votre accord, et cette page ne vous demande jamais votre code secret Mobile Money."],
        ] satisfies [string, string][])),
    [
      `Quand vais-je recevoir ${type === "service" ? "les instructions" : "mon achat"}\u00a0?`,
      `Tout de suite. ${free ? "Une fois vos coordonnées envoyées" : "Dès que le paiement est confirmé"}, la page de votre achat s'ouvre avec ${content}. Son lien vous permet d'y revenir quand vous voulez.`,
    ],
    ["Faut-il créer un compte\u00a0?", free ? "Non. Votre nom et votre e-mail suffisent." : "Non, et il n'y a pas d'abonnement. Votre nom, votre e-mail et votre numéro suffisent, et vous payez une seule fois."],
    ...(opensOnPhone ? ([["Est-ce que ça s'ouvre sur mon téléphone\u00a0?", "Oui, comme sur une tablette ou un ordinateur."]] satisfies [string, string][]) : []),
  ];
}

function Questions({ product }: { product: ViewProduct }) {
  return (
    <Section title="Questions fréquentes">
      <div className="-mt-1 border-t border-black/8">
        {questionsFor(product).map(([question, answer]) => (
          <details key={question} className="group border-b border-black/8">
            <summary className="flex min-h-[62px] cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[16.5px] leading-snug font-semibold tracking-[-0.018em] @max-xs:min-h-12 @max-xs:text-sm [&::-webkit-details-marker]:hidden">
              {question}
              <Plus aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-45" strokeWidth={2} />
            </summary>
            <p className="-mt-1 pr-8 pb-5 text-[15.5px] leading-[1.6] text-pretty text-ink-soft">{answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function SellerRow({ store, href }: { store: ViewStore; href?: string }) {
  const content = (
    <>
      <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={52} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13.5px] text-ink-muted">Vendu par</span>
        <span className="flex min-w-0 items-center gap-1.5">
          <strong className="truncate text-[17px] font-semibold tracking-[-0.022em]">{store.name}</strong>
          <VerifiedBadge size={17} className="shrink-0" />
        </span>
      </span>
      {href ? <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" strokeWidth={2} /> : null}
    </>
  );
  const cls = cn(CARD, "mx-5 mt-12 flex items-center gap-3.5 p-4 @max-xs:mx-4 @4xl:col-start-1 @4xl:mx-0 @4xl:mt-14");
  return href ? (
    <Link href={href} className={cn(cls, "pressable hover:border-field")}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}
