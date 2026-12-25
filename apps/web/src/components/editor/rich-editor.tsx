"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { BackgroundColor, Color, TextStyle } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Palette,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, LabelText } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { resizeImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { toEmbedUrl } from "@/lib/video";
import { VideoEmbed } from "./video-embed";

type Swatch = { value: string; name: string };

/** Couleurs de texte : lisibles sur fond blanc (le blanc sert sur un fond foncé). */
const TEXT_COLORS: Swatch[] = [
  { value: "#171717", name: "Noir" },
  { value: "#374151", name: "Anthracite" },
  { value: "#6B7280", name: "Gris" },
  { value: "#FFFFFF", name: "Blanc" },
  { value: "#0D6A6A", name: "Sarcelle" },
  { value: "#0E7490", name: "Turquoise" },
  { value: "#048263", name: "Vert" },
  { value: "#166534", name: "Vert forêt" },
  { value: "#4D7C0F", name: "Olive" },
  { value: "#1D4ED8", name: "Bleu" },
  { value: "#1E3A8A", name: "Bleu nuit" },
  { value: "#4338CA", name: "Indigo" },
  { value: "#6D28D9", name: "Violet" },
  { value: "#86198F", name: "Prune" },
  { value: "#BE185D", name: "Rose" },
  { value: "#9F1239", name: "Framboise" },
  { value: "#B91C1C", name: "Rouge" },
  { value: "#C2410C", name: "Orange" },
  { value: "#B45309", name: "Ambre" },
  { value: "#A16207", name: "Or" },
  { value: "#78350F", name: "Brun" },
];

/** Fonds de texte (surlignage) : clairs pour garder le texte lisible, puis quelques fonds vifs. */
const HIGHLIGHT_COLORS: Swatch[] = [
  { value: "#FEF08A", name: "Jaune" },
  { value: "#FEF3C7", name: "Sable" },
  { value: "#ECFCCB", name: "Citron vert" },
  { value: "#BBF7D0", name: "Vert" },
  { value: "#CCFBF1", name: "Menthe" },
  { value: "#CCE8E8", name: "Sarcelle" },
  { value: "#E0F2FE", name: "Ciel" },
  { value: "#BFDBFE", name: "Bleu" },
  { value: "#E0E7FF", name: "Lavande" },
  { value: "#DDD6FE", name: "Violet" },
  { value: "#F5D0FE", name: "Lilas" },
  { value: "#FBCFE8", name: "Rose" },
  { value: "#FFE4E6", name: "Pêche" },
  { value: "#FECACA", name: "Rouge" },
  { value: "#FED7AA", name: "Orange" },
  { value: "#E5E7EB", name: "Gris" },
  { value: "#FACC15", name: "Jaune vif" },
  { value: "#16A34A", name: "Vert vif" },
  { value: "#0D6A6A", name: "Sarcelle foncé" },
  { value: "#2563EB", name: "Bleu vif" },
  { value: "#DC2626", name: "Rouge vif" },
  { value: "#171717", name: "Noir" },
];

/** Texte noir ou blanc selon la clarté du fond (pour l'aperçu « A » des pastilles). */
function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? "#171717" : "#FFFFFF";
}

/** Couleur de l'éditeur (« #abc123 » ou « rgb(…) ») en « #rrggbb » pour le sélecteur libre. */
function toHex(value: string | null, fallback: string): string {
  if (!value) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  const m = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!m) return fallback;
  return `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("")}`;
}

type Panel = null | "link" | "video" | "color" | "highlight";

type RichEditorProps = {
  /** HTML initial. */
  value: string;
  onChange: (html: string) => void;
  /** Dossier des images : public-assets/<storeId>/content/… */
  storeId: string;
  label: string;
  /** Ajoute « (facultatif) » au libellé. */
  optional?: boolean;
  placeholder?: string;
  /** Classe « top-… » pour coller la barre d'outils sous un en-tête fixe. */
  stickyTopClass?: string;
  error?: string;
};

export function RichEditor({ value, onChange, storeId, label, optional, placeholder, stickyTopClass = "top-0", error }: RichEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          protocols: ["https", "mailto", "tel"],
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        },
      }),
      TextStyle,
      Color,
      BackgroundColor,
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      VideoEmbed,
      Placeholder.configure({ placeholder: placeholder ?? "Écrivez ici…" }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: "rich-content min-h-[240px] px-[18px] py-4 outline-none",
        "aria-label": label,
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">
        <LabelText optional={optional}>{label}</LabelText>
      </span>
      <div
        className={cn(
          "rounded-[20px] border-[1.5px] bg-white transition-[border-color,box-shadow] duration-150 focus-within:ring-4",
          error ? "border-danger focus-within:ring-danger/14" : "border-field focus-within:border-brand focus-within:ring-brand/14",
        )}
      >
        {editor ? (
          <Toolbar editor={editor} storeId={storeId} stickyTopClass={stickyTopClass} />
        ) : (
          <div aria-hidden className="h-[57px] border-b border-line-strong" />
        )}
        <EditorContent editor={editor} />
      </div>
      {error ? (
        <p role="alert" data-form-error className="text-[13.5px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Toolbar({ editor, storeId, stickyTopClass }: { editor: Editor; storeId: string; stickyTopClass: string }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [linkValue, setLinkValue] = useState("");
  const [videoValue, setVideoValue] = useState("");
  const [panelError, setPanelError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      paragraph: e.isActive("paragraph"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
      highlight: (e.getAttributes("textStyle").backgroundColor as string | undefined) ?? null,
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  function toggle(p: Exclude<Panel, null>) {
    setPanelError(undefined);
    if (panel === p) return setPanel(null);
    if (p === "link") setLinkValue((editor.getAttributes("link").href as string | undefined) ?? "");
    if (p === "video") setVideoValue("");
    setPanel(p);
  }

  function applyLink() {
    const href = linkValue.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return setPanel(null);
    }
    const normalized = /^(https?:|mailto:|tel:)/i.test(href) ? href : `https://${href}`;
    try {
      new URL(normalized);
    } catch {
      return setPanelError("Ce lien ne semble pas valide.");
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) {
      // Pas de texte sélectionné : on insère le lien lui-même.
      chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href: normalized } }] }).run();
    } else {
      chain.setLink({ href: normalized }).run();
    }
    setPanel(null);
  }

  function applyVideo() {
    const src = toEmbedUrl(videoValue);
    if (!src) return setPanelError("Collez un lien YouTube ou Vimeo, par exemple https://youtu.be/…");
    editor.chain().focus().setVideoEmbed({ src }).run();
    setPanel(null);
  }

  async function onImage(file: File | undefined) {
    if (!file) return;
    setPanel(null);
    setPanelError(undefined);
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) {
      setPanelError("Choisissez une image JPG, PNG ou WebP.");
      return;
    }
    setUploading(true);
    try {
      const blob = await resizeImage(file, 1600);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${storeId}/content/${crypto.randomUUID()}.${ext}`;
      const bucket = createClient().storage.from("public-assets");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      editor.chain().focus().setImage({ src: bucket.getPublicUrl(path).data.publicUrl, alt: "" }).run();
    } catch {
      setPanelError("Envoi de l'image impossible. Vérifiez votre connexion.");
    } finally {
      setUploading(false);
    }
  }

  const run = (fn: (e: Editor) => void) => () => {
    setPanel(null);
    fn(editor);
  };

  return (
    <div className={cn("sticky z-10 rounded-t-[18px] border-b border-line-strong bg-white", stickyTopClass)}>
      <ScrollRow>
        <Tool label="Annuler" disabled={!s.canUndo} onClick={run((e) => e.chain().focus().undo().run())}>
          <Undo2 />
        </Tool>
        <Tool label="Rétablir" disabled={!s.canRedo} onClick={run((e) => e.chain().focus().redo().run())}>
          <Redo2 />
        </Tool>
        <Divider />
        <Tool label="Texte normal" active={s.paragraph && !s.bullet && !s.ordered && !s.quote} onClick={run((e) => e.chain().focus().setParagraph().run())}>
          <Pilcrow />
        </Tool>
        <Tool label="Titre" active={s.h2} onClick={run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}>
          <Heading2 />
        </Tool>
        <Tool label="Sous-titre" active={s.h3} onClick={run((e) => e.chain().focus().toggleHeading({ level: 3 }).run())}>
          <Heading3 />
        </Tool>
        <Divider />
        <Tool label="Gras" active={s.bold} onClick={run((e) => e.chain().focus().toggleBold().run())}>
          <Bold />
        </Tool>
        <Tool label="Italique" active={s.italic} onClick={run((e) => e.chain().focus().toggleItalic().run())}>
          <Italic />
        </Tool>
        <Tool label="Souligné" active={s.underline} onClick={run((e) => e.chain().focus().toggleUnderline().run())}>
          <Underline />
        </Tool>
        <Tool label="Barré" active={s.strike} onClick={run((e) => e.chain().focus().toggleStrike().run())}>
          <Strikethrough />
        </Tool>
        <Tool label="Couleur du texte" active={panel === "color" || Boolean(s.color)} onClick={() => toggle("color")}>
          <span className="relative flex">
            <Palette />
            <span
              aria-hidden
              className="absolute -right-1 -bottom-1 size-2.5 rounded-full border border-white"
              style={{ background: s.color ?? "#171717" }}
            />
          </span>
        </Tool>
        <Tool label="Fond du texte" active={panel === "highlight" || Boolean(s.highlight)} onClick={() => toggle("highlight")}>
          <span className="relative flex">
            <Highlighter />
            <span
              aria-hidden
              className="absolute -right-1 -bottom-1 size-2.5 rounded-full border border-line-strong"
              style={{ background: s.highlight ?? "#FFFFFF" }}
            />
          </span>
        </Tool>
        <Divider />
        <Tool label="Aligner à gauche" active={!s.center && !s.right} onClick={run((e) => e.chain().focus().setTextAlign("left").run())}>
          <AlignLeft />
        </Tool>
        <Tool label="Centrer" active={s.center} onClick={run((e) => e.chain().focus().setTextAlign("center").run())}>
          <AlignCenter />
        </Tool>
        <Tool label="Aligner à droite" active={s.right} onClick={run((e) => e.chain().focus().setTextAlign("right").run())}>
          <AlignRight />
        </Tool>
        <Divider />
        <Tool label="Liste à puces" active={s.bullet} onClick={run((e) => e.chain().focus().toggleBulletList().run())}>
          <List />
        </Tool>
        <Tool label="Liste numérotée" active={s.ordered} onClick={run((e) => e.chain().focus().toggleOrderedList().run())}>
          <ListOrdered />
        </Tool>
        <Tool label="Citation" active={s.quote} onClick={run((e) => e.chain().focus().toggleBlockquote().run())}>
          <Quote />
        </Tool>
        <Tool label="Séparateur" onClick={run((e) => e.chain().focus().setHorizontalRule().run())}>
          <Minus />
        </Tool>
        <Divider />
        <Tool label="Lien" active={panel === "link" || s.link} onClick={() => toggle("link")}>
          <Link2 />
        </Tool>
        <Tool label="Ajouter une image" disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
        </Tool>
        <Tool label="Ajouter une vidéo" active={panel === "video"} onClick={() => toggle("video")}>
          <Clapperboard />
        </Tool>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void onImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </ScrollRow>

      {panel === "color" ? (
        <ColorPanel
          title="Couleur du texte"
          swatches={TEXT_COLORS}
          current={s.color}
          variant="text"
          resetLabel="Par défaut"
          onClose={() => setPanel(null)}
          onPick={(v, close) => {
            editor.chain().focus().setColor(v).run();
            if (close) setPanel(null);
          }}
          onLive={(v) => editor.chain().setColor(v).run()}
          onReset={() => {
            editor.chain().focus().unsetColor().run();
            setPanel(null);
          }}
        />
      ) : null}

      {panel === "highlight" ? (
        <ColorPanel
          title="Fond du texte"
          swatches={HIGHLIGHT_COLORS}
          current={s.highlight}
          variant="background"
          resetLabel="Aucun fond"
          onClose={() => setPanel(null)}
          onPick={(v, close) => {
            editor.chain().focus().setBackgroundColor(v).run();
            if (close) setPanel(null);
          }}
          onLive={(v) => editor.chain().setBackgroundColor(v).run()}
          onReset={() => {
            editor.chain().focus().unsetBackgroundColor().run();
            setPanel(null);
          }}
        />
      ) : null}

      {panel === "link" ? (
        <PanelShell onClose={() => setPanel(null)} title="Lien">
          <div
            className="flex flex-col gap-2 sm:flex-row"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
          >
            <Input
              autoFocus
              type="url"
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://wa.me/229… ou https://…"
              value={linkValue}
              onChange={(e) => setLinkValue(e.target.value)}
              aria-label="Adresse du lien"
              className="h-12 flex-1"
            />
            <div className="flex gap-2">
              {s.link ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    editor.chain().focus().extendMarkRange("link").unsetLink().run();
                    setPanel(null);
                  }}
                >
                  <Unlink aria-hidden />
                  Retirer
                </Button>
              ) : null}
              <Button className="flex-1 sm:flex-none" onClick={applyLink}>
                Appliquer
              </Button>
            </div>
          </div>
        </PanelShell>
      ) : null}

      {panel === "video" ? (
        <PanelShell onClose={() => setPanel(null)} title="Vidéo YouTube ou Vimeo">
          <div
            className="flex flex-col gap-2 sm:flex-row"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyVideo();
              }
            }}
          >
            <Input
              autoFocus
              type="url"
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://youtu.be/…"
              value={videoValue}
              onChange={(e) => setVideoValue(e.target.value)}
              aria-label="Lien de la vidéo"
              className="h-12 flex-1"
            />
            <Button onClick={applyVideo}>Insérer la vidéo</Button>
          </div>
        </PanelShell>
      ) : null}

      {panelError ? (
        <p role="alert" className="border-t border-line-strong px-4 py-2.5 text-[13.5px] font-medium text-danger">
          {panelError}
        </p>
      ) : null}
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active ?? undefined}
      disabled={disabled}
      // Garde la sélection du texte quand on touche la barre.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "pressable flex size-11 shrink-0 items-center justify-center rounded-[14px] [&_svg]:size-[19px]",
        active ? "bg-tint text-brand" : "text-ink-soft hover:bg-line hover:text-ink",
        "disabled:pointer-events-none disabled:opacity-35",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Barre défilante horizontale avec deux petites flèches (souris sans pavé tactile).
 * Une flèche n'apparaît que s'il reste des outils à voir de son côté.
 */
function ScrollRow({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    update();
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  const scrollBy = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * Math.max(160, (row.current?.clientWidth ?? 300) * 0.6), behavior: "smooth" });

  const arrow = (dir: 1 | -1) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={dir === 1 ? "Voir la suite des outils" : "Revenir au début des outils"}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => scrollBy(dir)}
      className={cn(
        "absolute top-0 bottom-0 z-[1] flex w-10 items-center text-ink-soft hover:text-ink",
        dir === 1 ? "right-0 justify-end rounded-tr-[18px] bg-gradient-to-l from-white via-white to-transparent pr-1.5" : "left-0 justify-start rounded-tl-[18px] bg-gradient-to-r from-white via-white to-transparent pl-1.5",
      )}
    >
      <span className="flex size-7 items-center justify-center rounded-full border border-line-strong bg-white">
        {dir === 1 ? <ChevronRight aria-hidden className="size-3.5" strokeWidth={2.4} /> : <ChevronLeft aria-hidden className="size-3.5" strokeWidth={2.4} />}
      </span>
    </button>
  );

  return (
    <div className="relative">
      {edges.left ? arrow(-1) : null}
      <div
        ref={row}
        role="toolbar"
        aria-label="Mise en forme"
        onScroll={update}
        className="flex items-center gap-0.5 overflow-x-auto rounded-t-[18px] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {edges.right ? arrow(1) : null}
    </div>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line-strong" />;
}

type ColorPanelProps = {
  title: string;
  swatches: Swatch[];
  /** Couleur actuelle de la sélection (« #… » ou « rgb(…) »), null si aucune. */
  current: string | null;
  /** text : pastille ronde de la couleur ; background : « A » sur le fond. */
  variant: "text" | "background";
  resetLabel: string;
  onClose: () => void;
  onPick: (value: string, close: boolean) => void;
  /** Application en direct pendant le choix libre (sans reprendre le focus). */
  onLive: (value: string) => void;
  onReset: () => void;
};

function ColorPanel({ title, swatches, current, variant, resetLabel, onClose, onPick, onLive, onReset }: ColorPanelProps) {
  const currentHex = current ? toHex(current, "") : "";
  const isPreset = swatches.some((c) => c.value.toLowerCase() === currentHex);
  const [custom, setCustom] = useState(() => toHex(current, variant === "text" ? "#0d6a6a" : "#fef08a"));
  const customActive = Boolean(currentHex) && !isPreset;

  return (
    <PanelShell onClose={onClose} title={title}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
        {swatches.map((c) => {
          const selected = currentHex === c.value.toLowerCase();
          return (
            <button
              key={c.value}
              type="button"
              aria-label={c.name}
              aria-pressed={selected}
              title={c.name}
              onClick={() => onPick(c.value, true)}
              className={cn(
                "pressable flex size-10 items-center justify-center justify-self-center rounded-full border-2",
                selected ? "border-ink" : "border-transparent",
              )}
            >
              {variant === "text" ? (
                <span aria-hidden className="size-7 rounded-full ring-1 ring-black/10 ring-inset" style={{ background: c.value }} />
              ) : (
                <span
                  aria-hidden
                  className="flex size-7 items-center justify-center rounded-md text-[13px] font-bold ring-1 ring-black/10 ring-inset"
                  style={{ background: c.value, color: inkOn(c.value) }}
                >
                  A
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label
          className={cn(
            "pressable relative flex h-11 cursor-pointer items-center gap-2 rounded-full border pr-4 pl-2 text-sm font-semibold hover:bg-line",
            customActive ? "border-ink" : "border-field",
          )}
        >
          <span
            aria-hidden
            className="size-7 rounded-full"
            style={{ background: "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)" }}
          />
          Autre couleur
          {customActive ? <span aria-hidden className="size-4 rounded-full ring-1 ring-black/10 ring-inset" style={{ background: currentHex }} /> : null}
          <input
            type="color"
            value={custom}
            aria-label={`${title} : choisir une autre couleur`}
            onChange={(e) => {
              setCustom(e.target.value);
              onLive(e.target.value);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <button
          type="button"
          onClick={onReset}
          className="pressable h-11 rounded-full border border-field px-4 text-sm font-semibold hover:bg-line"
        >
          {resetLabel}
        </button>
      </div>
    </PanelShell>
  );
}

function PanelShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-line-strong px-4 pt-2 pb-4 motion-safe:animate-fade-in">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{title}</span>
        <button
          type="button"
          aria-label="Fermer"
          onClick={onClose}
          className="pressable -mr-2 flex size-11 items-center justify-center rounded-full text-ink-muted hover:bg-line hover:text-ink"
        >
          <X aria-hidden className="size-[18px]" />
        </button>
      </div>
      {children}
    </div>
  );
}
