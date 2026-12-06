import { NextResponse } from "next/server";
import { storeUrl } from "@/lib/links";
import { getMyStore } from "@/lib/store";

/** « Voir ma boutique » : ouvre l'adresse publique de la boutique du vendeur. */
export async function GET(request: Request) {
  const store = await getMyStore();
  if (!store) return NextResponse.redirect(new URL("/creer-boutique", request.url));
  return NextResponse.redirect(storeUrl(store.slug));
}
