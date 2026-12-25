import type { NextRequest } from "next/server";
import { originalUrl, PICTURE_WIDTHS, type PictureFormat } from "@/lib/picture";

/** Le nom d'un fichier ne change jamais de contenu : gardé un an, par le CDN comme par le téléphone. */
const FOREVER = "public, max-age=31536000, s-maxage=31536000, immutable";
const TYPES: Record<PictureFormat, string> = { avif: "image/avif", webp: "image/webp", jpg: "image/jpeg" };

/** Image d'une boutique, réduite et réécrite dans un format léger (voir lib/picture.ts). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/i/[size]/[...path]">) {
  const { size, path } = await ctx.params;
  const [, w, format] = /^(\d+)\.(avif|webp|jpg)$/.exec(size) ?? [];
  const width = PICTURE_WIDTHS.find((known) => String(known) === w);
  const url = originalUrl(path.join("/"));
  if (!width || !url) return new Response("Image introuvable.", { status: 404 });

  try {
    const original = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!original.ok) return new Response("Image introuvable.", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
    const { default: sharp } = await import("sharp");
    const image = sharp(Buffer.from(await original.arrayBuffer()), { limitInputPixels: 50_000_000 }).resize({ width, withoutEnlargement: true });
    const output =
      format === "avif"
        ? image.avif({ quality: 50, effort: 2 })
        : format === "webp"
          ? image.webp({ quality: 74 })
          : image.flatten({ background: "#fff" }).jpeg({ quality: 78, progressive: true });
    return new Response(new Uint8Array(await output.toBuffer()), { headers: { "Content-Type": TYPES[format as PictureFormat], "Cache-Control": FOREVER } });
  } catch {
    // Format inattendu, délai dépassé : l'image d'origine vaut mieux que rien.
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "public, max-age=300" } });
  }
}
