import "server-only";
import sanitizeHtml from "sanitize-html";
import { EMBED_HOSTS } from "@/lib/video";

const COLOR = [/^#[0-9a-fA-F]{6}$/, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/];
const ALIGN = [/^(left|right|center|justify)$/];

/**
 * Nettoie la description riche avant enregistrement : seules les balises de
 * l'éditeur passent. Aucun script, aucun style libre, vidéos YouTube/Vimeo seulement.
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "h2", "h3", "strong", "em", "u", "s", "a", "ul", "ol", "li", "blockquote", "hr", "br", "img", "span", "div", "iframe"],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      span: ["style"],
      p: ["style"],
      h2: ["style"],
      h3: ["style"],
      div: ["data-video-embed"],
      iframe: ["src", "allow", "allowfullscreen", "loading", "title"],
    },
    allowedStyles: { "*": { color: COLOR, "background-color": COLOR, "text-align": ALIGN } },
    allowedSchemes: ["https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"], iframe: ["https"] },
    allowedIframeHostnames: EMBED_HOSTS,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    },
    // Un bloc vidéo sans lecteur autorisé ne doit pas rester vide.
    exclusiveFilter: (frame) => frame.tag === "div" && "data-video-embed" in frame.attribs && !frame.text && frame.mediaChildren.length === 0,
  }).trim();
}
