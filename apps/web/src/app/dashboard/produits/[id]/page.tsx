import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { fromStoredPricing, type ProductStatus, type ProductType } from "@/lib/products";
import { getMyStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { EditorSkeleton } from "../_components/editor-skeleton";
import { ProductEditor, type EditableProduct } from "./product-editor";

export const metadata: Metadata = { title: "Modifier le produit" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditProductPage({ params }: PageProps<"/dashboard/produits/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton title="Produit" icon="back" />}>
      <EditorLoader params={params} />
    </Suspense>
  );
}

async function EditorLoader({ params }: { params: PageProps<"/dashboard/produits/[id]">["params"] }) {
  const { id: productId } = await params;
  if (!UUID_RE.test(productId)) notFound();

  const store = await getMyStore();
  if (!store) redirect("/creer-boutique");

  const supabase = await createClient();
  const { data: p } = await supabase
    .from("products")
    .select(
      "id, type, status, name, slug, summary, description, cover_url, price_amount, compare_at_amount, currency, external_url, delivery_instructions, page_bg_color",
    )
    .eq("id", productId)
    .eq("store_id", store.id)
    .neq("status", "archived")
    .maybeSingle();
  if (!p) notFound();

  const [files, lessons] = await Promise.all([
    p.type === "file"
      ? supabase.from("product_files").select("id, file_name, size_bytes, mime_type").eq("product_id", p.id).order("position")
      : Promise.resolve({ data: [] as never[] }),
    p.type === "course"
      ? supabase.from("course_lessons").select("id, title, video_url, content").eq("product_id", p.id).order("position")
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const pricing = fromStoredPricing(Number(p.price_amount), p.compare_at_amount == null ? null : Number(p.compare_at_amount));

  const product: EditableProduct = {
    id: p.id,
    type: p.type as ProductType,
    status: p.status as Exclude<ProductStatus, "archived">,
    name: p.name,
    slug: p.slug,
    summary: p.summary ?? "",
    description: p.description ?? "",
    coverUrl: p.cover_url,
    base: pricing.base,
    promo: pricing.promo,
    externalUrl: p.external_url ?? "",
    instructions: p.delivery_instructions ?? "",
    pageBg: p.page_bg_color ?? null,
    files: (files.data ?? []).map((f: { id: string; file_name: string; size_bytes: number | null; mime_type: string | null }) => ({
      id: f.id,
      name: f.file_name,
      size: Number(f.size_bytes ?? 0),
      mime: f.mime_type ?? "",
    })),
    lessons: (lessons.data ?? []).map((l: { id: string; title: string; video_url: string | null; content: string | null }) => ({
      id: l.id,
      title: l.title,
      videoUrl: l.video_url,
      hasText: Boolean(l.content),
    })),
  };

  const { id, slug, name, currency, logoUrl, accentColor, bgColor, buyButtonStyle } = store;
  return <ProductEditor product={product} store={{ id, slug, name, currency, logoUrl, accentColor, bgColor, buyButtonStyle }} />;
}
