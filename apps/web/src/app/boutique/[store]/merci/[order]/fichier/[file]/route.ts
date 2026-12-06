import { NextResponse, type NextRequest } from "next/server";
import { api, ApiError } from "@/lib/api";

/** Téléchargement d'un fichier acheté : lien signé de courte durée, puis redirection. */
export async function GET(request: NextRequest, ctx: RouteContext<"/boutique/[store]/merci/[order]/fichier/[file]">) {
  const { order, file } = await ctx.params;
  const token = request.nextUrl.searchParams.get("t") ?? "";
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ua = request.headers.get("user-agent") ?? "";
  try {
    const { url } = await api<{ url: string }>(
      `/checkout/orders/${encodeURIComponent(order)}/files/${encodeURIComponent(file)}?t=${encodeURIComponent(token)}&ip=${encodeURIComponent(ip)}&ua=${encodeURIComponent(ua.slice(0, 300))}`,
    );
    return NextResponse.redirect(url);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return new NextResponse(status === 404 ? "Fichier introuvable." : "Téléchargement momentanément impossible. Réessayez.", {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
