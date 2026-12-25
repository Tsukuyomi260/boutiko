import "server-only";
import { picturePath } from "@/lib/picture";
import { TONE_SIZE, toneOf } from "@/lib/tone";

export type ImageSize = { width: number; height: number };

/** Couverture : teinte profonde de l'en-tête, et image floue de 300 octets montrée en attendant la vraie. */
export type CoverLook = { tone: string; blur: string };

/** Hébergeurs d'images dont on lit les dimensions : le nôtre, et ceux des vendeurs venus de Chariow. */
const KNOWN_HOSTS = new Set(["imagedelivery.net", "images.chariowcdn.com"]);
const HEAD_BYTES = 32_768;

/** Dimensions d'une image, lues dans ses premiers octets : la place est réservée, le texte ne saute pas. */
export async function imageSize(url: string): Promise<ImageSize | null> {
  if (!picturePath(url) && !KNOWN_HOSTS.has(hostOf(url))) return null;
  try {
    const res = await fetch(url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` }, signal: AbortSignal.timeout(6_000) });
    if (!res.ok || !res.body) return null;
    return readSize(await firstBytes(res.body));
  } catch {
    return null;
  }
}

export async function coverLook(url: string): Promise<CoverLook | null> {
  if (!picturePath(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const { default: sharp } = await import("sharp");
    const image = sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 50_000_000 });
    const [pixels, tiny] = await Promise.all([
      image.clone().resize(TONE_SIZE, TONE_SIZE, { fit: "cover" }).flatten({ background: "#fff" }).toColourspace("srgb").raw().toBuffer(),
      image.clone().resize(24).webp({ quality: 40 }).toBuffer(),
    ]);
    return { tone: toneOf(pixels, 3), blur: `data:image/webp;base64,${tiny.toString("base64")}` };
  } catch {
    return null;
  }
}

function hostOf(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" ? hostname : "";
  } catch {
    return "";
  }
}

async function firstBytes(body: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < HEAD_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  // L'hébergeur a pu ignorer « Range » : on ne télécharge pas la suite.
  void reader.cancel().catch(() => {});
  return Buffer.concat(chunks);
}

/** Largeur et hauteur écrites dans l'en-tête d'un fichier WebP, PNG ou JPEG. */
export function readSize(b: Buffer): ImageSize | null {
  if (b.length < 30) return null;
  const size = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null);

  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8X") return size(b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1);
    if (kind === "VP8 ") return size(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
    if (kind === "VP8L") {
      const bits = b.readUInt32LE(21);
      return size((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
    }
    return null;
  }
  if (b.readUInt32BE(0) === 0x89504e47) return size(b.readUInt32BE(16), b.readUInt32BE(20));
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      // SOF0 à SOF15 : la hauteur puis la largeur (sauf C4, C8 et CC, qui sont d'autres blocs).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return size(b.readUInt16BE(i + 7), b.readUInt16BE(i + 5));
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}
