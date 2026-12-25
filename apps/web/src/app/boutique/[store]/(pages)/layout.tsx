import { notFound } from "next/navigation";
import { StoreHeader } from "@/components/storefront/store-header";
import { getStorefront } from "@/lib/storefront";
import { storeFromParam } from "@/lib/storefront-path";

/** Paiement et achat : l'en-tête de la boutique, puis la page. */
export default async function StorePagesLayout({ children, params }: LayoutProps<"/boutique/[store]">) {
  const { slug, base } = storeFromParam((await params).store);
  const front = await getStorefront(slug);
  if (!front) notFound();
  return (
    <>
      <div className="@container">
        <StoreHeader store={front.store} href={base || "/"} />
      </div>
      <main className="flex-1">{children}</main>
    </>
  );
}
