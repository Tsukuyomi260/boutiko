import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense, type ReactNode } from "react";
import { ChevronDown, CircleAlert, Download, ExternalLink, KeyRound, MessageCircle, Star } from "lucide-react";
import { PixelEvent } from "@/components/storefront/meta-pixel";
import { FileTile, StepNumber, StoreTile } from "@/components/storefront/parts";
import { StatusIcon, StatusPanel, StatusText } from "@/components/storefront/payment-status";
import { PendingOrder } from "@/components/storefront/pending-order";
import { ProductCover } from "@/components/storefront/product-card";
import { RetryPayment } from "@/components/storefront/retry-payment";
import { ReviewBox, type MyReview } from "@/components/storefront/review-box";
import { buttonClasses, DrawnCheck } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/share-buttons";
import { api, ApiError } from "@/lib/api";
import { storeDates, timeZoneFor } from "@/lib/dates";
import { formatMoney, minorUnit } from "@/lib/format";
import { storeUrl } from "@/lib/links";
import { fileTitle, formatBytes, formatDuration, inFileOrder, isEmptyRichText, PRODUCT_TYPES, type ProductType } from "@/lib/products";
import { layoutRichText } from "@/lib/rich-text";
import { sanitizeRichText } from "@/lib/sanitize";
import { getStorefront, type PublicStore } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";
import { toEmbedUrl } from "@/lib/video";

export const metadata: Metadata = { title: "Votre achat", robots: { index: false, follow: false } };

/** Seule page de la boutique écrite à la demande : son contenu dépend du jeton de l'acheteur. */
export const instant = false;

type Status = {
  id: string;
  number: number;
  /** « failed » regroupe les paiements échoués et les commandes annulées ou remboursées. */
  status: "pending" | "paid" | "failed";
  /** null : commande annulée ou remboursée. */
  failure: { label: string; advice: string } | null;
  amount: number;
  currency: string;
};

type Lesson = { id: string; title: string; content: string | null; videoUrl: string | null; duration: number | null };

type Purchase = {
  id: string;
  type: ProductType;
  name: string;
  coverUrl: string | null;
  files: { id: string; name: string; size: number; mime: string | null }[];
  lessons: Lesson[];
  instructions: string | null;
  externalUrl: string | null;
};

type Access = { number: number; email: string | null; name: string | null; products: Purchase[] };

type OrderReviews = {
  /** Les avis s'ouvrent 24 h après l'achat. */
  open: boolean;
  opensAt: string;
  country: string | null;
  author: string;
  items: { productId: string; review: MyReview | null }[];
};

export default function ThankYouPage(props: PageProps<"/boutique/[store]/merci/[order]">) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-3.5 pt-2 sm:px-6 lg:gap-5 lg:pt-4">
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-black/4" />}>
        <ThankYou {...props} />
      </Suspense>
    </div>
  );
}

async function ThankYou({ params, searchParams }: PageProps<"/boutique/[store]/merci/[order]">) {
  const [{ store: param, order: orderId }, sp] = await Promise.all([params, searchParams]);
  const { slug: storeSlug, base } = storeFromParam(param);
  const token = typeof sp.t === "string" ? sp.t : "";
  const front = await getStorefront(storeSlug);
  if (!front || !token) notFound();
  const { store } = front;
  const storeHref = base || "/";
  const q = `?t=${encodeURIComponent(token)}`;

  // Service injoignable un instant : même écran que l'attente, il redemande tout seul.
  const status = await api<Status>(`/checkout/orders/${encodeURIComponent(orderId)}${q}`).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    return null;
  });

  if (!status || status.status === "pending") return <PendingOrder orderId={orderId} token={token} storeHref={storeHref} />;

  if (status.status === "failed") {
    return (
      <StatusPanel
        visual={<StatusIcon icon={CircleAlert} tone="danger" />}
        title={status.failure ? "Paiement non abouti" : "Commande annulée"}
        titleAs="h1"
        actions={<RetryPayment orderId={orderId} storeHref={storeHref} />}
      >
        <StatusText>{status.failure?.advice ?? "Cette commande a été annulée ou remboursée."}</StatusText>
      </StatusPanel>
    );
  }

  const [access, reviews] = await Promise.all([
    api<Access>(`/checkout/orders/${encodeURIComponent(orderId)}/access${q}`),
    // Avis illisibles : l'achat s'affiche quand même.
    api<{ reviews: OrderReviews | null }>(`/checkout/orders/${encodeURIComponent(orderId)}/reviews${q}`).then(
      (r) => r.reviews,
      () => null,
    ),
  ]);
  const firstName = access.name?.trim().split(/\s+/)[0];

  return (
    <>
      <section className="flex flex-col items-center gap-2 px-2 pt-3 pb-4 text-center lg:pb-5">
        <span className="mb-1.5 flex size-[76px] items-center justify-center rounded-full bg-accent text-accent-ink motion-safe:animate-pop">
          <DrawnCheck size={38} />
        </span>
        <h1 className="text-[29px] leading-tight font-bold tracking-[-0.035em] text-balance break-words lg:text-[36px]">Merci{firstName ? ` ${firstName}` : ""}&nbsp;!</h1>
        <p className="text-base text-pretty text-ink-soft">
          {status.amount > 0 ? `Votre paiement de ${formatMoney(status.amount, status.currency)} est confirmé.` : "Votre produit est à vous."}
        </p>
      </section>

      {access.products.map((p) => {
        const item = reviews?.open ? reviews.items.find((i) => i.productId === p.id) : undefined;
        return (
          <Fragment key={p.id}>
            <PurchaseCard store={store} product={p} fileHref={(id) => `${base}/merci/${orderId}/fichier/${id}${q}`} />
            {reviews && item ? <ReviewBox orderId={orderId} token={token} productId={p.id} storeName={store.name} author={reviews.author} initial={item.review} /> : null}
          </Fragment>
        );
      })}

      {/* Le seul moyen sûr de revenir : le lien de cette page. */}
      <section className="flex flex-col gap-3.5 rounded-card border border-line-strong bg-white p-[18px] sm:flex-row sm:items-center lg:p-5">
        <StoreTile icon={KeyRound} className="max-sm:hidden" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-[-0.02em]">Gardez le lien de cette page</h2>
          <p className="text-[14.5px] text-pretty text-ink-muted">Il rouvre votre achat à tout moment. Ne le partagez pas.</p>
        </div>
        <CopyButton value={`${storeUrl(storeSlug)}/merci/${orderId}${q}`} label="Copier le lien" className="shrink-0" />
      </section>

      {reviews && !reviews.open ? (
        <p className="flex items-center justify-center gap-2 px-2 text-center text-[14.5px] text-balance text-ink-soft">
          <Star aria-hidden className="size-[18px] shrink-0 fill-star text-star max-sm:hidden" strokeWidth={2} />
          Vous pourrez donner votre avis ici, à partir {opening(reviews)}.
        </p>
      ) : null}

      <p className="flex flex-col items-center gap-x-5 text-[14.5px] text-ink-muted sm:flex-row sm:justify-center">
        <span>Commande n° {status.number}</span>
        <Link href={storeHref} className="flex h-11 items-center font-semibold text-ink underline decoration-field underline-offset-4 hover:decoration-ink">
          Retour à la boutique
        </Link>
      </p>

      {store.metaPixelId ? (
        <PixelEvent
          event="Purchase"
          eventId={`order_${orderId}`}
          data={{
            value: status.amount / 10 ** minorUnit(status.currency),
            currency: status.currency,
            content_ids: access.products.map((p) => p.id),
            content_type: "product",
            num_items: access.products.length,
          }}
        />
      ) : null}
    </>
  );
}

/** « d'aujourd'hui à 18:05 », « de demain à 14:32 », à l'heure du pays de l'acheteur. */
function opening({ opensAt, country }: OrderReviews) {
  const dates = storeDates(timeZoneFor(country));
  const today = dates.key(opensAt) === dates.key(Date.now());
  return `${today ? "d'aujourd'hui" : "de demain"} à\u00a0${dates.hour(opensAt)}`;
}

/** Un produit acheté : ses fichiers ou ses leçons, puis le mot du vendeur. */
function PurchaseCard({ store, product: p, fileHref }: { store: PublicStore; product: Purchase; fileHref: (fileId: string) => string }) {
  const message = isEmptyRichText(p.instructions) ? null : p.instructions;
  return (
    <section aria-label={p.name} className="flex flex-col rounded-card border border-line-strong bg-white p-[18px] lg:rounded-panel lg:p-6">
      <div className="flex items-center gap-3.5">
        <ProductCover type={p.type} url={p.coverUrl} thumb eager className="size-16 rounded-[18px]" iconClassName="size-7" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="line-clamp-2 text-lg leading-snug font-semibold tracking-[-0.025em] break-words">{p.name}</h2>
          <span className="text-sm text-ink-muted">{contents(p)}</span>
        </div>
      </div>

      {p.type === "file" && p.files.length > 0 ? (
        <Block>
          <ul className="flex flex-col gap-2">
            {inFileOrder(p.files, (f) => f.name).map((f) => (
              <li key={f.id}>
                <a href={fileHref(f.id)} className="pressable flex items-center gap-3.5 rounded-[18px]">
                  <FileTile name={f.name} mime={f.mime} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-2 text-[15px] leading-snug font-medium wrap-anywhere">{fileTitle(f.name)}</span>
                    <span className="text-[13px] text-ink-muted">{formatBytes(f.size)}</span>
                  </span>
                  <span className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--store)] px-5 text-[15px] font-bold text-white max-sm:w-12 max-sm:px-0">
                    <Download aria-hidden className="size-5" strokeWidth={2.2} />
                    <span className="max-sm:sr-only">Télécharger</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {p.type === "course" && p.lessons.length > 0 ? (
        <Block>
          <ol className="-my-2 flex flex-col">
            {p.lessons.map((l, i) => (
              <LessonRow key={l.id} lesson={l} n={i + 1} />
            ))}
          </ol>
        </Block>
      ) : null}

      {message || p.externalUrl ? (
        <Block title="Message du vendeur">
          {message ? (
            /<[a-z][\s\S]*>/i.test(message) ? (
              <div className="rich-content" dangerouslySetInnerHTML={{ __html: layoutRichText(sanitizeRichText(message), { store, product: p }) }} />
            ) : (
              <p className="text-base leading-relaxed break-words whitespace-pre-line">{message}</p>
            )
          ) : null}
          {p.externalUrl ? (
            <a href={p.externalUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: "lg", className: "w-full sm:w-fit" })}>
              <MessageCircle aria-hidden strokeWidth={2.2} />
              Contacter le vendeur
            </a>
          ) : null}
        </Block>
      ) : null}
    </section>
  );
}

function contents(p: Purchase): string {
  if (p.type === "file" && p.files.length > 0) return p.files.length > 1 ? `${p.files.length} fichiers à télécharger` : "1 fichier à télécharger";
  if (p.type === "course" && p.lessons.length > 0) return p.lessons.length > 1 ? `${p.lessons.length} leçons` : "1 leçon";
  return PRODUCT_TYPES[p.type].label;
}

function Block({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="mt-[18px] flex flex-col gap-4 border-t border-line pt-[18px]">
      {title ? <h3 className="text-base font-semibold tracking-[-0.02em]">{title}</h3> : null}
      {children}
    </div>
  );
}

/** Une leçon : son titre, et son contenu quand on l'ouvre. La première est ouverte. */
function LessonRow({ lesson, n }: { lesson: Lesson; n: number }) {
  const embed = lesson.videoUrl ? toEmbedUrl(lesson.videoUrl) : null;
  return (
    <li className="border-line not-last:border-b">
      <details className="group" open={n === 1}>
        <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3.5 py-2 [&::-webkit-details-marker]:hidden">
          <StepNumber n={n} />
          <span className="min-w-0 flex-1 text-[15.5px] leading-snug font-semibold break-words">{lesson.title}</span>
          {lesson.duration ? <span className="shrink-0 text-[13px] text-ink-muted">{formatDuration(lesson.duration)}</span> : null}
          <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" strokeWidth={2} />
        </summary>
        <div className="flex flex-col gap-3.5 pt-1 pb-5">
          {embed ? (
            <div className="aspect-video overflow-hidden rounded-[20px] bg-ink">
              <iframe src={embed} title={lesson.title} allow="fullscreen; picture-in-picture" allowFullScreen className="size-full" loading="lazy" />
            </div>
          ) : lesson.videoUrl ? (
            <a href={lesson.videoUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "soft", className: "w-fit" })}>
              <ExternalLink aria-hidden strokeWidth={2.2} />
              Ouvrir la vidéo
            </a>
          ) : null}
          {lesson.content ? <p className="text-base leading-relaxed break-words whitespace-pre-line text-ink-soft">{lesson.content}</p> : null}
        </div>
      </details>
    </li>
  );
}
