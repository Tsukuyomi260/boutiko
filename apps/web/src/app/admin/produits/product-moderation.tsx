"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Eye, EyeOff, FileText, PlayCircle, X } from "lucide-react";
import { Button, LoadingDots } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { checkoutUrl, productUrl } from "@/lib/links";
import { formatBytes } from "@/lib/products";
import { getProductPreview, setProductStatus, type ProductPreview } from "../actions";

/** Aperçu rapide (brouillons compris) + retrait / remise en vente. */
export function ProductModeration({ id, storeSlug, slug, status }: { id: string; storeSlug: string; slug: string; status: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const published = status === "published";

  async function openPreview() {
    dialog.current?.showModal();
    if (preview) return;
    setLoading(true);
    const res = await getProductPreview(id);
    setLoading(false);
    if (res.ok) setPreview(res.data);
    else setError(res.error);
  }

  async function toggle() {
    setBusy(true);
    setError(null);
    const res = await setProductStatus(id, storeSlug, published ? "draft" : "published");
    setBusy(false);
    setConfirm(false);
    if (!res.ok) return setError(res.error);
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="secondary" onClick={() => void openPreview()}>
          <Eye aria-hidden strokeWidth={2} />
          Aperçu
        </Button>
        {published ? (
          <>
            <a href={productUrl(storeSlug, slug)} target="_blank" rel="noopener noreferrer" className="pressable flex h-9 items-center rounded-[8px] px-2.5 text-[13px] font-semibold text-brand-2 hover:bg-subtle">
              Page produit ↗
            </a>
            <a href={checkoutUrl(storeSlug, slug)} target="_blank" rel="noopener noreferrer" className="pressable flex h-9 items-center rounded-[8px] px-2.5 text-[13px] font-semibold text-brand-2 hover:bg-subtle">
              Paiement ↗
            </a>
          </>
        ) : null}
        {published && confirm ? (
          <span className="flex items-center gap-1.5">
            <Button size="sm" variant="danger" disabled={busy} onClick={() => void toggle()}>
              {busy ? <LoadingDots /> : "Confirmer le retrait"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Annuler
            </Button>
          </span>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className={published ? "text-danger hover:bg-danger-bg" : ""}
            disabled={busy}
            onClick={() => (published ? setConfirm(true) : void toggle())}
          >
            {published ? <EyeOff aria-hidden strokeWidth={2} /> : null}
            {published ? "Retirer de la vente" : busy ? <LoadingDots /> : "Remettre en ligne"}
          </Button>
        )}
      </div>
      {error ? <p className="text-xs text-danger">{error}</p> : null}

      <dialog
        ref={dialog}
        aria-label="Aperçu du produit"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[20px] bg-white p-0 text-ink backdrop:bg-ink/40 open:motion-safe:animate-sheet-up sm:m-auto sm:max-w-[640px] sm:rounded-panel"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-3">
          <strong className="text-[15px]">Aperçu du produit</strong>
          <button type="button" aria-label="Fermer" onClick={() => dialog.current?.close()} className="pressable flex size-9 items-center justify-center rounded-field text-ink-muted hover:bg-subtle">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        {loading || !preview ? (
          <div className="flex h-60 items-center justify-center text-ink-muted">{error ?? <LoadingDots />}</div>
        ) : (
          <div className="flex flex-col gap-4 p-4">
            <div className="flex gap-3">
              <div className="size-24 shrink-0 overflow-hidden rounded-card bg-tint">
                {preview.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview.coverUrl} alt="" className="size-full object-cover" />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <strong className="text-[17px] leading-snug">{preview.name}</strong>
                <span className="text-[13px] text-ink-muted">
                  {preview.storeName} · {preview.ownerEmail}
                </span>
                <span className="text-sm font-bold tabular-nums">
                  {formatMoney(preview.price, preview.currency)}
                  {preview.compareAt && preview.compareAt > preview.price ? (
                    <span className="ml-2 font-normal text-ink-muted line-through">{formatMoney(preview.compareAt, preview.currency)}</span>
                  ) : null}
                </span>
              </div>
            </div>
            {preview.summary ? <p className="text-sm text-ink-soft">{preview.summary}</p> : null}

            <Block title="Ce que l'acheteur reçoit">
              {preview.files.length ? (
                <ul className="flex flex-col gap-1.5">
                  {preview.files.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <FileText aria-hidden className="size-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1 break-all">{f.name}</span>
                      <span className="text-xs text-ink-muted">{formatBytes(f.size)}</span>
                    </li>
                  ))}
                </ul>
              ) : preview.lessons.length ? (
                <ol className="flex flex-col gap-1.5">
                  {preview.lessons.map((l, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <PlayCircle aria-hidden className="size-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">{l.title}</span>
                      {l.videoUrl ? (
                        <a href={l.videoUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-2">
                          Vidéo ↗
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-ink-muted">{preview.type === "service" ? "Service : voir les instructions ci-dessous." : "Aucun contenu ajouté."}</p>
              )}
            </Block>

            <Block title="Description">
              {preview.descriptionHtml ? <div className="rich-content text-sm" dangerouslySetInnerHTML={{ __html: preview.descriptionHtml }} /> : <p className="text-sm text-ink-muted">Aucune description.</p>}
            </Block>

            {preview.instructionsHtml || preview.externalUrl ? (
              <Block title="Instructions après achat">
                {preview.instructionsHtml ? <div className="rich-content text-sm" dangerouslySetInnerHTML={{ __html: preview.instructionsHtml }} /> : null}
                {preview.externalUrl ? (
                  <a href={preview.externalUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block truncate text-sm font-semibold text-brand-2">
                    Lien de contact : {preview.externalUrl}
                  </a>
                ) : null}
              </Block>
            ) : null}
          </div>
        )}
      </dialog>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-card border border-line-strong p-3">
      <h3 className="text-xs font-bold tracking-wide text-ink-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}
