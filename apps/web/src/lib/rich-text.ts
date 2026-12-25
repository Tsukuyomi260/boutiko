/**
 * Mise en page des descriptions de produit, au moment de les afficher : le texte enregistré
 * par le vendeur n'est jamais modifié.
 *
 * Beaucoup de descriptions sont collées depuis WhatsApp, ChatGPT ou un autre site : espaces
 * insécables partout (les mots se coupent au milieu sur un téléphone), surlignage blanc, puces
 * tapées à la main, boutons « Acheter » vers une ancienne adresse. On relit donc le HTML (déjà
 * nettoyé par sanitizeRichText) sous forme de blocs simples, on les range, puis on les réécrit.
 *
 * Sans dépendance : le même code sert la page publique et l'aperçu du vendeur.
 */
import type { BuyButtonStyle } from "./buy-button";

export type RichImage = { src: string; alt: string };

export type RichTextOptions = {
  store: { slug: string; buyButtonStyle: BuyButtonStyle };
  /** `slug` : absent tant que le produit n'est pas enregistré. */
  product: { name: string; slug?: string };
  /** HTML d'une image (formats légers, place réservée). Par défaut : l'image d'origine. */
  image?: (image: RichImage) => string;
};

type Mark = { tag: string; attrs: string; href?: string };
/** Morceau de texte d'un seul style. « \n » : retour à la ligne voulu. */
type Run = { text: string; marks: Mark[] };
type Text = { kind: "text"; tag: "p" | "h2" | "h3"; align?: string; runs: Run[] };
type Item = { icon?: string; blocks: Block[] };
type Look = "checks" | "icons";
type Block =
  | Text
  | { kind: "list"; tag: "ul" | "ol"; look?: Look; start?: number; items: Item[] }
  | { kind: "quote"; blocks: Block[] }
  | { kind: "image"; image: RichImage }
  | { kind: "video"; html: string }
  | { kind: "rule" }
  | { kind: "buy"; label: string };

/** Nos adresses, l'ancienne comprise : des descriptions y renvoient encore. */
const OWN_DOMAINS = ["boutiko.org", process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "boutiko.site"];

const NB = "\u00a0";
const CHECK = /^[✅✔☑✓]\ufe0f?\s*/u;
const BULLET = /^(?:[•▪●◦‣■►➤➢]|\*(?!\*))\s*/u;
const DASH = /^[-–—]\s+/u;
const NUMBER = /^(\d{1,2})[.)]\s+/;
const EMOJI = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3)(?:\ufe0f|[\u{1f3fb}-\u{1f3ff}]|\u200d\p{Extended_Pictographic}\ufe0f?)*)\s*/u;
const RULE = /^(?:⸻+|[-–—_*=•·.~]{3,}|(?:[-–—_*=•·]\s){2,}[-–—_*=•·])$/u;

/** Description prête à afficher. */
export function layoutRichText(html: string, options: RichTextOptions): string {
  const image = options.image ?? plainImage;
  return parts(arrange(parse(html, options), options.product.name))
    .map((blocks) => `<div class="part">${blocks.map((block) => render(block, options, image)).join("")}</div>`)
    .join("");
}

/** Images de la description, dans l'ordre. */
export function richTextImages(html: string): string[] {
  return tokenize(html).flatMap((t) => (t.tag === "img" && !t.close ? [attribute(t.attrs, "src")] : []).filter(Boolean));
}

/* ─── Lecture ──────────────────────────────────────────────────────────── */

type Token = { raw: string; tag?: string; close?: boolean; attrs: string };

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  const re = /<(\/?)([a-z][a-z0-9]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>|[^<]+|</gi;
  for (const m of html.matchAll(re)) tokens.push(m[2] ? { raw: m[0], tag: m[2].toLowerCase(), close: m[1] === "/", attrs: m[3] ?? "" } : { raw: m[0], attrs: "" });
  return tokens;
}

function attribute(attrs: string, name: string): string {
  return decode(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i").exec(attrs)?.[1] ?? "");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: NB };
function decode(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex?: string, dec?: string, name?: string) => {
    if (name) return ENTITIES[name] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const BLOCK_TAGS = new Set(["p", "h2", "h3", "ul", "ol", "li", "blockquote", "div", "hr", "img"]);
const INLINE_TAGS = new Set(["strong", "em", "u", "s", "a", "span"]);

function parse(html: string, options: RichTextOptions): Block[] {
  const tokens = tokenize(html);
  let i = 0;

  /** Blocs jusqu'à la balise fermante demandée (ou la fin). */
  function blocks(end?: string): Block[] {
    const out: Block[] = [];
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.close && t.tag && BLOCK_TAGS.has(t.tag)) {
        i++;
        if (t.tag === end) break;
        continue;
      }
      if (!t.tag || !BLOCK_TAGS.has(t.tag)) {
        // Texte posé sans paragraphe.
        text("p", undefined, out);
        continue;
      }
      i++;
      if (t.tag === "p" || t.tag === "h2" || t.tag === "h3") text(t.tag, /text-align:\s*(center|right|justify)/i.exec(attribute(t.attrs, "style"))?.[1], out, t.tag);
      else if (t.tag === "ul" || t.tag === "ol") out.push(list(t.tag));
      else if (t.tag === "blockquote") out.push({ kind: "quote", blocks: blocks("blockquote") });
      else if (t.tag === "hr") out.push({ kind: "rule" });
      else if (t.tag === "img") out.push(...picture(t));
      else if (t.tag === "div" && /data-video-embed/i.test(t.attrs)) out.push(video(t));
      else out.push(...blocks(t.tag));
    }
    return out;
  }

  function list(tag: "ul" | "ol"): Block {
    const items: Item[] = [];
    while (i < tokens.length) {
      const t = tokens[i++];
      if (t.tag === tag && t.close) break;
      if (t.tag === "li" && !t.close) items.push({ blocks: blocks("li") });
    }
    return { kind: "list", tag, items };
  }

  function video(open: Token): Block {
    let raw = open.raw;
    while (i < tokens.length) {
      const t = tokens[i++];
      raw += t.raw;
      if (t.tag === "div" && t.close) break;
    }
    return { kind: "video", html: raw };
  }

  /** Texte d'un bloc. Une image posée au milieu le coupe en deux. */
  function text(tag: Text["tag"], align: string | undefined, out: Block[], end?: string) {
    let runs: Run[] = [];
    const flush = () => {
      if (runs.length > 0) out.push({ kind: "text", tag, align, runs });
      runs = [];
    };
    const open: (Mark | { tag: string; attrs?: undefined })[] = [];
    while (i < tokens.length) {
      const t = tokens[i];
      if (!t.tag) {
        const value = decode(t.raw).replace(/\s*\n\s*/g, " ");
        runs.push({ text: value, marks: open.filter((m): m is Mark => m.attrs !== undefined) });
      } else if (t.tag === "br") {
        runs.push({ text: "\n", marks: [] });
      } else if (t.tag === "img") {
        flush();
        out.push(...picture(t));
      } else if (BLOCK_TAGS.has(t.tag)) {
        if (t.close && t.tag === end) i++;
        break;
      } else if (INLINE_TAGS.has(t.tag)) {
        if (t.close) {
          const at = open.findLastIndex((m) => m.tag === t.tag);
          if (at >= 0) open.splice(at, 1);
        } else open.push(mark(t, options) ?? { tag: t.tag });
      }
      i++;
    }
    flush();
  }

  return blocks();
}

function picture(t: Token): Block[] {
  const src = attribute(t.attrs, "src");
  return src ? [{ kind: "image", image: { src, alt: attribute(t.attrs, "alt") } }] : [];
}

/** Mise en forme d'un morceau de texte ; null si elle n'apporte rien (surlignage blanc, texte noir). */
function mark(t: Token, options: RichTextOptions): Mark | null {
  if (t.tag === "a") {
    const href = ownLink(attribute(t.attrs, "href"), options);
    if (!href) return null;
    // Page de la boutique : même onglet. Autre site : nouvel onglet.
    const target = href.startsWith("../") ? "" : ' target="_blank" rel="noopener noreferrer nofollow"';
    return { tag: "a", attrs: ` href="${escape(href)}"${target}`, href };
  }
  if (t.tag !== "span") return { tag: t.tag!, attrs: "" };
  const style = attribute(t.attrs, "style");
  const background = color(style, /background-color:\s*([^;]+)/i);
  const ink = color(style, /(?:^|;)\s*color:\s*([^;]+)/i);
  const parts = [
    background && Math.min(...background.rgb) < 248 ? `background-color:${background.css}` : "",
    // Du blanc sans fond serait invisible, du presque noir se confond avec le texte.
    ink && Math.max(...ink.rgb) > 45 && (background || Math.min(...ink.rgb) < 235) ? `color:${ink.css}` : "",
  ].filter(Boolean);
  return parts.length > 0 ? { tag: "span", attrs: ` style="${parts.join(";")}"` } : null;
}

function color(style: string, re: RegExp): { css: string; rgb: number[] } | null {
  const css = re.exec(style)?.[1].trim() ?? "";
  if (/^#[0-9a-f]{6}$/i.test(css)) return { css, rgb: [1, 3, 5].map((at) => parseInt(css.slice(at, at + 2), 16)) };
  const m = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(css);
  return m ? { css: `rgb(${m[1]},${m[2]},${m[3]})`, rgb: [m[1], m[2], m[3]].map(Number) } : null;
}

/**
 * Lien vers la boutique elle-même, sur l'adresse actuelle ou l'ancienne : écrit par rapport à la
 * page produit (« ../payer/guide »), il marche sur le sous-domaine comme dans l'aperçu.
 * La page de ce produit devient son paiement : l'acheteur y est déjà.
 */
function ownLink(href: string, { store, product }: RichTextOptions): string {
  const m = /^https?:\/\/([a-z0-9-]+)\.([a-z0-9.-]+)(\/[^\s]*)?$/i.exec(href.trim());
  if (!m || !OWN_DOMAINS.includes(m[2].toLowerCase())) return /^(?:https?:|mailto:|tel:)/i.test(href) ? href : "";
  const [, slug, , path = "/"] = m;
  if (slug.toLowerCase() !== store.slug) return `https://${slug}.${OWN_DOMAINS[1]}${path}`;
  const page = /^\/(?:p|payer)\/([a-z0-9-]+)\/?(?:[?#].*)?$/.exec(path)?.[1];
  return page && page === product.slug ? `../payer/${page}` : `..${path}`;
}

/* ─── Rangement ────────────────────────────────────────────────────────── */

const textOf = (runs: Run[]) => runs.map((r) => r.text).join("");

/** Morceau [start, end) du texte, styles compris. */
function slice(runs: Run[], start: number, end = Infinity): Run[] {
  const out: Run[] = [];
  let at = 0;
  for (const r of runs) {
    const text = r.text.slice(Math.max(0, start - at), Math.max(0, end - at));
    if (text) out.push({ ...r, text });
    at += r.text.length;
  }
  return out;
}

/** Espaces : un seul entre deux mots, insécable là où le français le demande, aucun au bord d'une ligne. */
function typeset(runs: Run[]): Run[] {
  // Chaque remplacement garde la même longueur : les styles restent calés sur le texte.
  const full = textOf(runs)
    .replace(/[\u00a0\u202f\u2007\t\r]/g, " ")
    .replace(/ (?=[:;?!»%])/g, NB)
    .replace(/« /g, `«${NB}`)
    .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${NB}`)
    .replace(/(\d) (?=(?:F|FCFA|CFA|XOF|XAF|GNF|FC|€|\$|Go|Mo|Ko|h|min|km|kg|cm|mm|m)(?![\p{L}\d]))/gu, `$1${NB}`)
    .replace(/(F|\d) (?=CFA(?![\p{L}\d]))/gu, `$1${NB}`);

  const isSpace = (c: string) => c === " " || c === NB || c === "\n";
  const keep: boolean[] = [];
  for (let i = 0; i < full.length; i++) keep[i] = !(full[i] === " " && (i === 0 || isSpace(full[i - 1])));
  for (let i = full.length - 1, edge = true; i >= 0; i--) {
    if (full[i] === "\n") edge = true;
    else if (isSpace(full[i])) keep[i] = keep[i] && !edge;
    else edge = false;
  }
  // « niveau🔥 » : l'emoji se détache du mot, sans passer seul à la ligne.
  const gaps = new Set(Array.from(full.matchAll(/(?<=[\p{L}\d%!?.)])(?=\p{Extended_Pictographic})(?![©®™])/gu), (m) => m.index));
  let first = 0;
  while (first < full.length && isSpace(full[first])) first++;
  let last = full.length;
  while (last > first && isSpace(full[last - 1])) last--;

  const out: Run[] = [];
  let at = 0;
  for (const r of runs) {
    let text = "";
    for (let k = at; k < at + r.text.length; k++) if (k >= first && k < last && keep[k]) text += (gaps.has(k) ? NB : "") + full[k];
    at += r.text.length;
    if (text) out.push({ ...r, text });
  }
  return out;
}

/** « ligne 1 ⏎ ✅ ligne 2 » ou « ✔ a · ✔ b » : une ligne par point. */
function splitLines(block: Text): Text[] {
  const full = textOf(block.runs);
  const lines: [number, number][] = [];
  let start = 0;
  for (const m of full.matchAll(/\n+|\s*[·•|]\s*(?=[✅✔☑✓])/gu)) {
    lines.push([start, m.index]);
    start = m.index + m[0].length;
  }
  if (lines.length === 0) return [block];
  lines.push([start, full.length]);
  const marked = lines.filter(([a, b]) => CHECK.test(full.slice(a, b)) || BULLET.test(full.slice(a, b))).length;
  if (marked === 0 || (marked === 1 && lines.length > 2)) return [block];
  return lines.filter(([a, b]) => full.slice(a, b).trim()).map(([a, b]) => ({ ...block, runs: typeset(slice(block.runs, a, b)) }));
}

/** Écrit en majuscules, à quelques lettres près. */
export const isCaps = (text: string) => {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length >= 6 && letters.filter((c) => c !== c.toLowerCase()).length / letters.length > 0.9;
};

/** Même titre à la casse, aux accents et aux emojis près. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

type Marker = "check" | "bullet" | "dash" | "number" | "emoji";
function markerOf(block: Block | undefined): { kind: Marker; length: number; icon: string } | null {
  if (block?.kind !== "text" || block.tag !== "p") return null;
  const text = textOf(block.runs);
  const found = (kind: Marker, m: RegExpExecArray | null) => (m && m[0].length < text.length ? { kind, length: m[0].length, icon: m[1] ?? "" } : null);
  return (
    found("check", CHECK.exec(text)) ??
    found("bullet", BULLET.exec(text)) ??
    found("dash", DASH.exec(text)) ??
    found("number", NUMBER.exec(text)) ??
    (block.align === "center" ? null : found("emoji", EMOJI.exec(text)))
  );
}
/** En dessous, ce n'est pas une liste : une phrase qui commence par un tiret, un emoji ou un nombre. */
const LEAST: Record<Marker, number> = { check: 1, bullet: 1, dash: 2, number: 3, emoji: 2 };
const LOOKS: Partial<Record<Marker, Look>> = { check: "checks", emoji: "icons" };

/** Paragraphes à puces tapées à la main → vraies listes. */
function gatherLists(blocks: Block[]): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < blocks.length; ) {
    const first = markerOf(blocks[i]);
    if (!first) {
      out.push(blocks[i++]);
      continue;
    }
    const items: Item[] = [];
    let next = i;
    for (let m: typeof first | null = first; m; m = markerOf(blocks[next])) {
      const block = blocks[next] as Text;
      const stripped: Text = { ...block, align: undefined, runs: slice(block.runs, m.length) };
      if (m.kind === "check" || m.kind === first.kind) {
        if (m.kind !== first.kind || (m.kind === "number" && Number(m.icon) !== Number(first.icon) + items.length)) break;
        items.push({ icon: m.kind === "emoji" ? m.icon : undefined, blocks: [stripped] });
      } else if (first.kind === "check" && (m.kind === "bullet" || m.kind === "dash")) {
        // « ✅ Un thème », suivi de ses points « * » : ils se rangent dessous.
        const { blocks: inside } = items.at(-1)!;
        const sub = inside.at(-1)!;
        if (sub.kind === "list") sub.items.push({ blocks: [stripped] });
        else inside.push({ kind: "list", tag: "ul", items: [{ blocks: [stripped] }] });
      } else break;
      next++;
    }
    const centered = items.length === 1 && (blocks[i] as Text).align === "center";
    if (items.length < LEAST[first.kind] || centered) out.push(...blocks.slice(i, next));
    else if (first.kind === "number") out.push({ kind: "list", tag: "ol", start: Number(first.icon), items });
    else out.push({ kind: "list", tag: "ul", look: LOOKS[first.kind], items });
    i = next;
  }
  return out;
}

/** Liste dont chaque point commence par ✅ ou par un emoji : il devient la puce. Un tiret tapé en plus de la puce s'en va. */
function dressList(list: Extract<Block, { kind: "list" }>): Block {
  if (list.look || list.items.length === 0) return list;
  const markers = list.items.map((item) => markerOf(item.blocks[0]));
  const strip = (item: Item, m: NonNullable<ReturnType<typeof markerOf>>): Item => {
    const [first, ...rest] = item.blocks as [Text, ...Block[]];
    return { icon: m.kind === "emoji" ? m.icon : undefined, blocks: [{ ...first, runs: slice(first.runs, m.length) }, ...rest] };
  };
  const kind = markers[0]?.kind;
  if (!kind || kind === "number" || markers.some((m) => m?.kind !== kind) || (kind === "emoji" && list.items.length < 2))
    return { ...list, items: list.items.map((item, i) => (markers[i]?.kind === "dash" || markers[i]?.kind === "bullet" ? strip(item, markers[i]) : item)) };
  return { ...list, tag: "ul", look: LOOKS[kind], items: list.items.map((item, i) => strip(item, markers[i]!)) };
}

const isBuy = (r: Run) => r.marks.some((m) => m.href?.startsWith("../payer/"));

/** « ACHETER », « 👉 [Accéder au guide] » : une ligne entière qui mène au paiement est un bouton. */
function buyLabel(block: Text): string | null {
  const inside = textOf(block.runs.filter(isBuy));
  const outside = textOf(block.runs.filter((r) => !isBuy(r)));
  if (!inside.trim() || /[\p{L}\d]/u.test(outside)) return null;
  const label = inside.replace(/\p{Extended_Pictographic}|[\ufe0f\u200d[\]()→⇒»«]/gu, "").replace(/\s+/g, " ").trim();
  if (!label || label.length > 60) return null;
  if (!isCaps(label)) return label;
  // Tout en majuscules, un bouton crie : on garde les sigles, pas le reste.
  const calm = label.replace(/[\p{L}’']+/gu, (word) => (/^(PDF|ZIP|IA|VIP|CV|PC|USB)$/.test(word) ? word : word.toLowerCase()));
  return calm.charAt(0).toUpperCase() + calm.slice(1).replace(/ (?=[!?])/g, NB);
}

/** « CLIQUE SUR LE BOUTON [Obtenir mon accès] » : la phrase, puis un vrai bouton. */
function splitBuy(block: Text): Text[] {
  const end = block.runs.findLastIndex((r) => !isBuy(r) && /[\p{L}\d]/u.test(r.text)) + 1;
  const before = block.runs.slice(0, end);
  if (end === 0 || end === block.runs.length || before.some(isBuy) || textOf(before).length > 90) return [block];
  return [
    { ...block, runs: typeset(before) },
    { ...block, runs: typeset(block.runs.slice(end)) },
  ];
}

/** Une ligne courte, toute en majuscules ou toute en gras : le vendeur en a fait un intertitre. */
function isTitle(block: Text): boolean {
  const text = textOf(block.runs);
  if (markerOf(block)?.kind === "check" || /[.,;:]$/.test(text)) return false;
  return isCaps(text) ? text.length <= 90 : text.length <= 60 && block.runs.every((r) => !r.text.trim() || r.marks.some((m) => m.tag === "strong"));
}

/** « ! » ou « 📱 » seuls sur leur ligne : ils rejoignent la phrase d'avant ou le titre d'après. */
function joinStrays(blocks: Block[]): Block[] {
  const out: Block[] = [];
  let icon: Run[] = [];
  for (const block of blocks) {
    if (block.kind !== "text") {
      out.push(block);
      continue;
    }
    const text = textOf(block.runs);
    const previous = out.at(-1);
    if (/^[!?.…]{1,3}$/.test(text) && previous?.kind === "text") {
      out[out.length - 1] = { ...previous, runs: [...previous.runs, { text: /^[!?]/.test(text) ? NB + text : text, marks: block.runs[0].marks }] };
    } else if (block.tag !== "p" && icon.length > 0) {
      out[out.length - 1] = { ...block, runs: [...icon, { text: NB, marks: [] }, ...block.runs] };
    } else out.push(block);
    icon = block.tag === "p" && EMOJI.exec(text)?.[0] === text ? block.runs : [];
  }
  return out;
}

const NEXT_LINE = /^[^\p{Ll}]/u;
/** Ligne courte sans point final, juste au-dessus d'une liste ou d'un long paragraphe : c'est son titre. */
function raiseTitles(blocks: Block[]): Block[] {
  return blocks.map((block, i) => {
    if (block.kind !== "text" || block.tag !== "p") return block;
    const text = textOf(block.runs);
    if (text.length > 70 || /\n|[.,;:!?…]$/.test(text) || (text.match(/\p{L}/gu) ?? []).length < 8) return block;
    const [previous, next] = [blocks[i - 1], blocks[i + 1]];
    const above = previous?.kind === "text" ? textOf(previous.runs) : null;
    const below = next?.kind === "text" && next.tag === "p" ? textOf(next.runs) : "";
    const alone = previous?.kind !== "text" || (previous.tag === "p" && above!.length > 70);
    const title = NUMBER.test(text) || next?.kind === "list" || (alone && below.length > 110 && NEXT_LINE.test(below));
    return title ? { ...block, tag: "h3" } : block;
  });
}

/** Chaque bloc remis au propre : espaces, lignes vides, traits, boutons. */
function tidy(blocks: Block[], inList = false): Block[] {
  return blocks.flatMap((block): Block[] => {
    if (block.kind === "list") {
      const items = block.items.map((item) => ({ ...item, blocks: tidy(item.blocks, true) })).filter((item) => item.blocks.length > 0);
      return items.length > 0 ? [dressList({ ...block, items })] : [];
    }
    if (block.kind === "quote") {
      const inner = arrange(block.blocks);
      return inner.length > 0 ? [{ ...block, blocks: inner }] : [];
    }
    if (block.kind !== "text") return [block];

    const clean: Text = { ...block, runs: typeset(block.runs) };
    const text = textOf(clean.runs);
    if (!text) return [];
    if (inList) return [clean];
    if (RULE.test(text)) return [{ kind: "rule" }];
    return splitBuy(clean).flatMap((part): Block[] => {
      const label = buyLabel(part);
      if (label) return [{ kind: "buy", label }];
      if (part.tag !== "p") return [part];
      return isTitle(part) ? [{ ...part, tag: "h3" }] : splitLines(part);
    });
  });
}

function arrange(blocks: Block[], productName?: string): Block[] {
  const out = joinStrays(tidy(blocks));
  // Le nom du produit est déjà écrit en grand au-dessus.
  const [first] = out;
  if (productName && first?.kind === "text" && first.tag !== "p" && plain(textOf(first.runs)) === plain(productName)) out.shift();

  return raiseTitles(gatherLists(out)).filter((block, i, all) => {
    const previous = all[i - 1];
    if (block.kind === "rule") return previous && previous.kind !== "rule" && all.slice(i + 1).some((b) => b.kind !== "rule");
    return !(block.kind === "buy" && previous?.kind === "buy");
  });
}

/**
 * Parties de la description : un titre et ce qui le suit. Tant qu'une partie est loin de l'écran,
 * le téléphone ne la calcule pas (globals.css, `.part`) : la page s'affiche bien plus tôt.
 */
function parts(blocks: Block[]): Block[][] {
  const out: Block[][] = [];
  blocks.forEach((block, i) => {
    const previous = blocks[i - 1];
    const isTitle = (b: Block | undefined) => b?.kind === "text" && b.tag !== "p";
    const opens = isTitle(block) || block.kind === "image" || block.kind === "video";
    const long = (out.at(-1)?.length ?? 0) >= 8 && block.kind === "text" && previous?.kind === "text" && !isTitle(previous);
    if (!previous || block.kind === "rule" || long || (opens && previous.kind !== "rule" && !isTitle(previous))) out.push([]);
    out.at(-1)!.push(block);
  });
  return out;
}

/* ─── Écriture ─────────────────────────────────────────────────────────── */

const plainImage = ({ src, alt }: RichImage) => `<img src="${escape(src)}" alt="${escape(alt)}" loading="lazy" decoding="async">`;

const ARROW =
  '<svg class="buy-arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';

function render(block: Block, options: RichTextOptions, image: (i: RichImage) => string): string {
  const children = (blocks: Block[]) => blocks.map((b) => render(b, options, image)).join("");
  switch (block.kind) {
    case "text": {
      const text = textOf(block.runs);
      const heading = block.tag !== "p";
      const names = heading ? [isCaps(text) ? "caps" : "", text.length > 80 ? "long" : ""].filter(Boolean).join(" ") : "";
      return `<${block.tag}${names ? ` class="${names}"` : ""}${block.align ? ` style="text-align:${block.align}"` : ""}>${inline(block.runs)}</${block.tag}>`;
    }
    case "list":
      return `<${block.tag}${block.look ? ` class="${block.look}"` : ""}${block.start && block.start > 1 ? ` start="${block.start}" style="counter-reset:n ${block.start - 1}"` : ""}>${block.items
        .map((item) => `<li>${item.icon ? `<span class="icon" aria-hidden="true">${escape(item.icon)}</span><div>${children(item.blocks)}</div>` : children(item.blocks)}</li>`)
        .join("")}</${block.tag}>`;
    case "quote":
      return `<blockquote>${children(block.blocks)}</blockquote>`;
    case "image":
      return image(block.image);
    case "video":
      return block.html;
    case "rule":
      return "<hr>";
    case "buy":
      return `<a class="buy-btn rich-buy" data-anim="${options.store.buyButtonStyle}" href="../payer/${options.product.slug ?? ""}">${escape(block.label)}${ARROW}</a>`;
  }
}

function inline(runs: Run[]): string {
  let out = "";
  const open: Mark[] = [];
  const same = (a: Mark | undefined, b: Mark | undefined) => a && b && a.tag === b.tag && a.attrs === b.attrs;
  for (const r of runs) {
    let kept = 0;
    while (kept < open.length && same(open[kept], r.marks[kept])) kept++;
    while (open.length > kept) out += `</${open.pop()!.tag}>`;
    for (const m of r.marks.slice(kept)) {
      out += `<${m.tag}${m.attrs}>`;
      open.push(m);
    }
    out += r.text === "\n" ? "<br>" : escape(r.text);
  }
  while (open.length > 0) out += `</${open.pop()!.tag}>`;
  return out;
}
