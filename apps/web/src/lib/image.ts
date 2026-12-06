/**
 * Réduit une image côté navigateur avant envoi : une photo de téléphone (3–8 Mo)
 * devient un WebP carré d'environ 30 Ko. Indispensable sur réseau 3G.
 */
export async function squareImage(file: File, size = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    // Recadrage centré en carré, sans déformer.
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const target = Math.min(size, side);

    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    // Safari ancien : pas d'encodeur WebP → repli en JPEG.
    if (blob && blob.type === "image/webp") return blob;
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!jpeg) throw new Error("encode");
    return jpeg;
  } finally {
    bitmap.close();
  }
}
