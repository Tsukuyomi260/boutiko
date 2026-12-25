"use client";

import { useDeferredValue, useEffect, useMemo, useRef, type CSSProperties } from "react";
import { PhonePreview, PreviewButton as PreviewSheetButton } from "@/components/dashboard/phone-preview";
import { StoreAvatar } from "@/components/store/store-avatar";
import { ProductView, type ViewStore } from "@/components/storefront/product-view";
import { VerifiedBadge } from "@/components/storefront/verified-badge";
import type { ProductType } from "@/lib/products";
import { storeColors } from "@/lib/theme";
import type { LessonRow } from "../actions";
import type { ExistingFile } from "./file-manager";

export type PreviewStore = ViewStore & { bgColor: string };

/** Le produit tel qu'il est en train d'être écrit. */
export type ProductDraft = {
  type: ProductType;
  name: string;
  summary: string;
  coverUrl: string | null;
  base: number | null;
  promo: number | null;
  currency: string;
  description: string;
  files: ExistingFile[];
  lessons: LessonRow[];
  /** Fond propre à la page ; null = fond de la boutique. */
  pageBg?: string | null;
};

/** Partie de la page que le vendeur est en train de remplir : l'aperçu s'y rend tout seul. */
export type PreviewPart = "top" | "included" | "description";

type PreviewProps = { store: PreviewStore; draft: ProductDraft; part: PreviewPart };

const VIDEO_STILL =
  '<svg viewBox="0 0 48 48" width="48" height="48" style="position:absolute;inset:0;margin:auto"><circle cx="24" cy="24" r="24" fill="#fff"/><path d="M19.5 15.5 33 24 19.5 32.5z" fill="#171717"/></svg>';
const NO_DESCRIPTION = '<p style="color:var(--color-ink-muted)">Votre description s\'affichera ici.</p>';

/** Page produit de la boutique, remplie avec le brouillon. Rien n'y est cliquable. */
function PreviewPage({ store, draft, part }: PreviewProps) {
  // La description peut être longue : on la redessine quand la frappe laisse un répit.
  const description = useDeferredValue(draft.description);
  const descriptionHtml = useMemo(
    // Les vidéos sont remplacées par une image fixe : sinon elles se rechargeraient à chaque lettre.
    () => description.replace(/<iframe[^>]*>\s*<\/iframe>/gi, VIDEO_STILL) || (part === "description" ? NO_DESCRIPTION : ""),
    [description, part],
  );
  const validPromo = draft.promo != null && draft.base != null && draft.promo < draft.base;

  return (
    <div inert style={storeColors({ accentColor: store.accentColor, bgColor: draft.pageBg ?? store.bgColor })} className="min-h-full bg-[var(--sf-bg)] pb-5">
      <div className="flex h-[54px] items-center gap-2.5 px-5 pt-1">
        <StoreAvatar name={store.name} logoUrl={store.logoUrl} color={store.accentColor} size={30} />
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[15px] font-bold tracking-[-0.01em]">{store.name}</span>
          <VerifiedBadge size={16} className="shrink-0" />
        </span>
      </div>
      <ProductView
        store={store}
        product={{
          type: draft.type,
          name: draft.name.trim() || "Nom du produit",
          summary: draft.summary.trim() || null,
          coverUrl: draft.coverUrl,
          base: draft.base,
          promo: validPromo ? draft.promo : null,
          currency: draft.currency,
          descriptionHtml,
          outline: {
            files: draft.files.map((f) => ({ name: f.name, size: f.size, mime: f.mime || null })),
            modules: [{ title: "", lessons: draft.lessons.map((l) => ({ title: l.title, duration: null, preview: false })) }],
          },
        }}
        coverClassName="max-h-(--cover-h)"
      />
    </div>
  );
}

/** Ordinateur : l'aperçu dans un téléphone, à droite du formulaire. */
export function PreviewPanel({ note = "Il change pendant que vous écrivez.", className, ...props }: PreviewProps & { note?: string; className?: string }) {
  const screen = useRef<HTMLDivElement>(null);
  const { part } = props;
  // La liste des fichiers ou des leçons n'existe qu'une fois remplie.
  const filled = part !== "included" || props.draft.type === "service" || props.draft.files.length + props.draft.lessons.length > 0;

  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const target = part === "top" ? null : el.querySelector<HTMLElement>(`[data-part="${part}"]`);
    el.scrollTo({ top: target ? target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 14 : 0 });
  }, [part, filled]);

  return (
    <PhonePreview
      note={note}
      className={className}
      screenRef={screen}
      // L'image se réduit dans une fenêtre basse : le prix et le bouton restent visibles.
      screenStyle={{ "--cover-h": "clamp(136px, 100cqh - 356px, 280px)" } as CSSProperties}
    >
      <PreviewPage {...props} />
    </PhonePreview>
  );
}

/** Téléphone : bouton « Aperçu » qui ouvre la page produit par-dessus le formulaire. */
export function PreviewButton({ className, ...props }: PreviewProps & { className?: string }) {
  return (
    <PreviewSheetButton className={className}>
      <PreviewPage {...props} />
    </PreviewSheetButton>
  );
}
