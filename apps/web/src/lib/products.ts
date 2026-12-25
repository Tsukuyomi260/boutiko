import { minorUnit } from "@/lib/format";

export type ProductType = "file" | "course" | "service";
export type ProductStatus = "draft" | "published" | "archived";

export const PRODUCT_TYPES: Record<ProductType, { label: string; description: string }> = {
  file: {
    label: "Fichier à télécharger",
    description: "Ebook, PDF, modèle, musique, pack… livré automatiquement après paiement.",
  },
  course: {
    label: "Formation",
    description: "Des leçons en vidéo ou en texte, accessibles juste après l'achat.",
  },
  service: {
    label: "Service",
    description: "Coaching, consultation, prestation\u00a0: l'acheteur vous contacte après paiement.",
  },
};

export const PRODUCT_NAME_MAX = 140;
export const PRODUCT_SUMMARY_MAX = 300;
/** Description riche (HTML) : limite large, le texte visible reste bien plus court. */
export const PRODUCT_DESCRIPTION_MAX = 60_000;
export const LESSON_TITLE_MAX = 140;
/** Prix max accepté (unités minimales) : garde-fou contre les fautes de frappe. */
export const PRICE_MAX = 100_000_000_00;

/** Libellé court de la devise affiché à côté du prix. */
export function currencySuffix(currency: string): string {
  switch (currency) {
    case "XOF":
    case "XAF":
      return "F CFA";
    case "GNF":
      return "FG";
    case "CDF":
      return "FC";
    default:
      return currency;
  }
}

const NBSP = " ";

/**
 * Nettoie la saisie d'un prix pendant la frappe et la regroupe par milliers :
 * « 15000 » → « 15 000 ». Accepte une virgule pour les devises à centimes.
 */
export function formatPriceTyping(raw: string, currency: string): string {
  const decimals = minorUnit(currency);
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(".", ",");
  const [intPart = "", ...rest] = cleaned.split(",");
  const intDigits = intPart.replace(/^0+(?=\d)/, "").slice(0, 12);
  const grouped = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  if (decimals === 0 || rest.length === 0) return grouped;
  return `${grouped || "0"},${rest.join("").slice(0, decimals)}`;
}

/** « 15 000 » → 15000 (unités minimales) ; null si vide ou invalide. */
export function parsePrice(display: string, currency: string): number | null {
  const decimals = minorUnit(currency);
  const normalized = display.replace(/[\s  ]/g, "").replace(",", ".");
  if (normalized === "") return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 10 ** decimals);
}

/** 15000 → « 15 000 » pour pré-remplir le champ. */
export function priceToInput(amount: number | null | undefined, currency: string): string {
  if (amount == null) return "";
  const decimals = minorUnit(currency);
  const value = amount / 10 ** decimals;
  const [i, d] = value.toFixed(decimals).split(".");
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return d && Number(d) !== 0 ? `${grouped},${d}` : grouped;
}

/** Taille lisible : 2,4 Mo. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const units = ["Ko", "Mo", "Go"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toLocaleString("fr-FR", { maximumFractionDigits: value < 10 ? 1 : 0 })}${NBSP}${units[i]}`;
}

const KINDS: [RegExp, string][] = [
  [/pdf/, "PDF"],
  [/zip|rar|7z|tar|compressed/, "ZIP"],
  [/^image\//, "Image"],
  [/^audio\//, "Audio"],
  [/^video\//, "Vidéo"],
  [/word/, "DOCX"],
  [/sheet|excel/, "XLSX"],
  [/presentation|powerpoint/, "PPTX"],
];

/** Format d'un fichier en un mot : « PDF », « ZIP »… ; null s'il est inconnu. */
export function fileKind(name: string, mime: string | null): string | null {
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1];
  return ext && /[a-z]/i.test(ext) ? ext.toUpperCase() : (KINDS.find(([re]) => re.test(mime ?? ""))?.[1] ?? null);
}

/** Nom de fichier lisible par l'acheteur : « guide_couture-2026 (1).pdf » → « guide couture 2026 ». */
export function fileTitle(name: string): string {
  const base = name
    // « guide.pdf.pdf » : l'extension est parfois écrite deux fois.
    .replace(/(\.[a-z0-9]{2,5})\1*$/i, "")
    .replace(/(?:\s*\(\d+\))+$/, "")
    // Suffixe que Google Drive ajoute aux dossiers téléchargés : « -20261221T154856Z-1-001 ».
    .replace(/-\d{8}T\d{6}Z(?:-\d+)*$/, "");
  // Les tirets ne remplacent des espaces que s'il n'y en a pas.
  const words = (/[\s_]/.test(base) ? base.replace(/_/g, " ") : base.replace(/-+/g, " ")).replace(/\s+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : name;
}

/** Fichiers tous numérotés (« 01 - … », « Module 2 … ») : dans l'ordre des numéros. Sinon, dans l'ordre d'ajout. */
export function inFileOrder<T>(files: T[], nameOf: (file: T) => string): T[] {
  const numbered = files.map((file) => ({ file, n: Number(/^\p{L}*\s*(\d{1,3})(?!\d)/u.exec(nameOf(file))?.[1] ?? NaN) }));
  if (new Set(numbered.map(({ n }) => n)).size < files.length || numbered.some(({ n }) => Number.isNaN(n))) return files;
  return numbered.sort((a, b) => a.n - b.n).map(({ file }) => file);
}

/** Durée d'une vidéo : « 12 min », « 1 h 05 ». */
export function formatDuration(seconds: number): string {
  const m = Math.round(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${Math.max(m, 1)} min`;
}

/** Nom de fichier sûr pour le stockage, en gardant l'extension. */
export function safeFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) : "";
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "fichier"}${ext ? `.${ext}` : ""}`;
}

/** Lien vidéo accepté : https uniquement (YouTube, Vimeo, Drive…). */
export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Prix : le vendeur saisit un prix de base et, s'il veut, un prix promotionnel.
 * En base : price_amount = prix payé (promo s'il existe), compare_at_amount = prix de base barré.
 */
export function toStoredPricing(base: number, promo: number | null) {
  return promo != null && promo < base
    ? { price_amount: promo, compare_at_amount: base }
    : { price_amount: base, compare_at_amount: null };
}

export function fromStoredPricing(price: number, compareAt: number | null) {
  return compareAt != null && compareAt > price ? { base: compareAt, promo: price } : { base: price, promo: null };
}

/** Pourcentage de réduction arrondi : 15 000 → 7 500 = 50. */
export function discountPercent(base: number, promo: number): number {
  return base > 0 ? Math.round((1 - promo / base) * 100) : 0;
}

/** Texte riche vide ? (« <p></p> » produit par l'éditeur.) */
export function isEmptyRichText(html: string | null | undefined): boolean {
  if (!html) return true;
  if (/<(img|iframe)[\s>/]/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";
}
