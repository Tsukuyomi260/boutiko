import { squareImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";

/** Formats acceptés pour un logo ou une couverture (attribut `accept` du champ de fichier). */
export const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

/**
 * Image carrée, réduite sur l'appareil puis envoyée dans le dossier public de la boutique.
 * `path` : début du chemin, ex. « <boutique>/logo- ». Le nom est unique : le navigateur
 * et le CDN peuvent garder l'image longtemps en mémoire.
 */
export async function uploadSquareImage(file: File, path: string, size: number): Promise<{ url: string } | { error: string }> {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return { error: "Choisissez une image JPG, PNG ou WebP." };
  try {
    const blob = await squareImage(file, size);
    const name = `${path}${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
    const bucket = createClient().storage.from("public-assets");
    const { error } = await bucket.upload(name, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw error;
    return { url: bucket.getPublicUrl(name).data.publicUrl };
  } catch {
    return { error: "Envoi impossible. Vérifiez votre connexion puis réessayez." };
  }
}
