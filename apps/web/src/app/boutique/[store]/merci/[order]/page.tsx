import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarCheck, CircleAlert, Download, ExternalLink, FileText, Mail, PlayCircle } from "lucide-react";
import { PixelEvent } from "@/components/storefront/meta-pixel";
import { PendingOrder } from "@/components/storefront/pending-order";
import { DrawnCheck } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { formatMoney, minorUnit } from "@/lib/format";
import { formatBytes } from "@/lib/products";
import { sanitizeRichText } from "@/lib/sanitize";
import { getStorefront } from "@/lib/storefront";
import { storeBasePath } from "@/lib/storefront-path";
import { toEmbedUrl } from "@/lib/video";

export const metadata: Metadata = { title: "Votre achat", robots: { index: false, follow: false } };

type Status = {
  id: string;
  number: number;
  status: "pending" | "paid" | "failed";
  failure: { label: string; advice: string } | null;
  amount: number;
  currency: string;
};

type Access = {
  number: number;
  email: string | null;
  name: string | null;
  products: {
    id: string;
    type: "file" | "course" | "service";
    name: string;
    coverUrl: string | null;
    files: { id: string; name: string; size: number }[];
    lessons: { id: string; title: string; content: string | null; videoUrl: string | null; duration: number | null }[];
    instructions: string | null;
    externalUrl: string | null;
  }[];
};

export default function ThankYouPage(props: PageProps<"/boutique/[store]/merci/[order]">) {
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:pt-12">
      <Suspense fallback={<div aria-hidden className="h-[320px] rounded-panel bg-subtle" />}>
        <ThankYou {...props} />
      </Suspense>
    </div>
  );
}

async function ThankYou({ params, searchParams }: PageProps<"/boutique/[store]/merci/[order]">) {
  const [{ store: storeSlug, order: orderId }, sp] = await Promise.all([params, searchParams]);
  const token = typeof sp.t === "string" ? sp.t : "";
  const front = await getStorefront(storeSlug);
  if (!front || !token) notFound();
  const base = await storeBasePath(storeSlug);
  const q = `?t=${encodeURIComponent(token)}`;

  let status: Status;
  try {
    status = await api<Status>(`/checkout/orders/${encodeURIComponent(orderId)}${q}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  if (status.status === "pending") return <PendingOrder orderId={orderId} token={token} />;

  if (status.status === "failed") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-panel border border-line-strong px-5 py-10 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-danger-bg text-danger">
          <CircleAlert aria-hidden className="size-8" strokeWidth={1.8} />
        </span>
        <h1 className="text-xl font-bold">Paiement non abouti</h1>
        <p className="text-[15px] text-ink-soft">{status.failure?.advice ?? "Le paiement n'a pas abouti."}</p>
        <Link href={base || "/"} className="text-sm font-semibold text-brand-2 hover:text-brand">
          Retour à la boutique
        </Link>
      </div>
    );
  }

  const access = await api<Access>(`/checkout/orders/${encodeURIComponent(orderId)}/access${q}`);
  const firstName = access.name?.split(" ")[0];

  return (
    <>
      <section className="flex flex-col items-center gap-3 text-center motion-safe:animate-rise">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-accent text-accent-ink">
          <DrawnCheck size={36} />
        </span>
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em]">Merci{firstName ? ` ${firstName}` : ""} !</h1>
        <p className="text-[15px] text-ink-soft">
          Paiement de {formatMoney(status.amount, status.currency)} confirmé · commande n° {status.number}
        </p>
        {access.email ? (
          <p className="flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1.5 text-[13px] text-ink-soft">
            <Mail aria-hidden className="size-3.5" strokeWidth={2.2} />
            Accès envoyé à <strong className="font-semibold text-ink">{access.email}</strong>
          </p>
        ) : null}
      </section>

      {access.products.map((p) => (
        <section key={p.id} aria-label={p.name} className="flex flex-col gap-3">
          <h2 className="text-[17px] font-bold">{p.name}</h2>

          {p.type === "file" ? (
            <ul className="flex flex-col gap-2">
              {p.files.map((f) => (
                <li key={f.id}>
                  <a
                    href={`${base}/merci/${orderId}/fichier/${f.id}${q}`}
                    className="pressable flex items-center gap-3 rounded-card border border-line-strong p-3 hover:bg-sidebar"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-tint text-brand">
                      <FileText aria-hidden className="size-5" strokeWidth={1.9} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold">{f.name}</span>
                      <span className="text-xs text-ink-muted">{formatBytes(f.size)}</span>
                    </span>
                    <span
                      className="flex h-10 shrink-0 items-center gap-1.5 rounded-field px-3 text-sm font-bold text-white"
                      style={{ background: "var(--store)" }}
                    >
                      <Download aria-hidden className="size-4" strokeWidth={2.4} />
                      Télécharger
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          {p.type === "course" ? (
            <ol className="flex flex-col gap-2">
              {p.lessons.map((l, i) => {
                const embed = l.videoUrl ? toEmbedUrl(l.videoUrl) : null;
                return (
                  <li key={l.id}>
                    <details className="group rounded-card border border-line-strong open:border-[var(--store)]" open={i === 0}>
                      <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-bold text-brand">
                          {i + 1}
                        </span>
                        <span className="flex-1 text-sm font-semibold">{l.title}</span>
                        {l.videoUrl ? <PlayCircle aria-hidden className="size-5 text-ink-muted" strokeWidth={1.8} /> : null}
                      </summary>
                      <div className="flex flex-col gap-3 px-3 pb-4">
                        {embed ? (
                          <div className="aspect-video overflow-hidden rounded-[12px] bg-ink">
                            <iframe src={embed} title={l.title} allow="fullscreen; picture-in-picture" allowFullScreen className="size-full" loading="lazy" />
                          </div>
                        ) : l.videoUrl ? (
                          <a href={l.videoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm font-semibold text-brand-2">
                            <ExternalLink aria-hidden className="size-4" /> Ouvrir la vidéo
                          </a>
                        ) : null}
                        {l.content ? <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{l.content}</p> : null}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          ) : null}

          {/* Instructions après achat (tous les types) */}
          {p.instructions || p.externalUrl ? (
            <div className="flex flex-col gap-3 rounded-card border border-line-strong p-4">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <CalendarCheck aria-hidden className="size-4 text-brand" strokeWidth={2} />
                Instructions du vendeur
              </span>
              {p.instructions ? (
                /<[a-z][\s\S]*>/i.test(p.instructions) ? (
                  <div className="rich-content text-[15px]" dangerouslySetInnerHTML={{ __html: sanitizeRichText(p.instructions) }} />
                ) : (
                  <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{p.instructions}</p>
                )
              ) : null}
              {p.externalUrl ? (
                <a
                  href={p.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pressable flex h-12 items-center justify-center gap-2 rounded-[12px] text-[15px] font-bold text-white hover:brightness-110"
                  style={{ background: "var(--store)" }}
                >
                  <ExternalLink aria-hidden className="size-4" strokeWidth={2.4} />
                  Contacter le vendeur
                </a>
              ) : null}
            </div>
          ) : null}
        </section>
      ))}

      <p className="text-center text-[13px] text-ink-muted">
        Gardez l&apos;e-mail de confirmation : il vous redonne accès à votre achat à tout moment.
      </p>

      {front.store.metaPixelId ? (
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
