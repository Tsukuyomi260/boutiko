"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PhonePreview, PreviewButton as PreviewSheetButton } from "@/components/dashboard/phone-preview";
import { ProductView, type ViewStore } from "@/components/storefront/product-view";
import { picturePath, pictureUrl } from "@/lib/picture";
import { isEmptyRichText, type ProductType } from "@/lib/products";
import { layoutRichText } from "@/lib/rich-text";
import { storeColors } from "@/lib/theme";
import { TONE_SIZE, toneOf } from "@/lib/tone";
import type { LessonRow } from "../actions";
import type { ExistingFile } from "./file-manager";

export type PreviewStore = ViewStore & { slug: string; bgColor: string };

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

/** Teinte de la couverture, trouvée dans le navigateur comme elle le sera sur le serveur (lib/image-info.ts). */
function useTone(url: string | null): string | undefined {
  const [found, setFound] = useState<{ url: string; tone: string }>();

  useEffect(() => {
    if (!url) return;
    let current = true;
    const path = picturePath(url);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = TONE_SIZE;
      const c = canvas.getContext("2d");
      if (!c || !current) return;
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      c.fillStyle = "#fff";
      c.fillRect(0, 0, TONE_SIZE, TONE_SIZE);
      c.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, TONE_SIZE, TONE_SIZE);
      try {
        setFound({ url, tone: toneOf(c.getImageData(0, 0, TONE_SIZE, TONE_SIZE).data, 4) });
      } catch {
        // Image d'un autre site, illisible ici : l'en-tête reste clair.
      }
    };
    image.src = path ? pictureUrl(path, 120, "webp") : url;
    return () => {
      current = false;
    };
  }, [url]);

  return found && found.url === url ? found.tone : undefined;
}

/** Page produit de la boutique, remplie avec le brouillon. Rien n'y est cliquable. */
function PreviewPage({ store, draft, part }: PreviewProps) {
  // La description peut être longue : on la redessine quand la frappe laisse un répit.
  const description = useDeferredValue(draft.description);
  const name = draft.name.trim();
  const descriptionHtml = useMemo(() => {
    if (isEmptyRichText(description)) return part === "description" ? NO_DESCRIPTION : "";
    // Les vidéos sont remplacées par une image fixe : sinon elles se rechargeraient à chaque lettre.
    return layoutRichText(description, { store, product: { name } }).replace(/<iframe[^>]*>\s*<\/iframe>/gi, VIDEO_STILL);
  }, [description, part, store, name]);
  const tone = useTone(draft.coverUrl);
  const validPromo = draft.promo != null && draft.base != null && draft.promo < draft.base;

  return (
    <div inert style={storeColors({ accentColor: store.accentColor, bgColor: draft.pageBg ?? store.bgColor })} className="min-h-full bg-[var(--sf-bg)] pb-5">
      <ProductView
        store={store}
        product={{
          type: draft.type,
          name: name || "Nom du produit",
          summary: draft.summary.trim() || null,
          coverUrl: draft.coverUrl,
          look: { tone },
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
