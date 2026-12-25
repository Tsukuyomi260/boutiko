import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { slugError, slugIdeas } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";

/** Réponse à « cette adresse est-elle libre ? » : sinon, pourquoi, et une autre qui l'est. */
export type AddressCheck = { free: boolean; problem?: string; suggestion?: string };

/**
 * Vérifie l'adresse pendant la frappe. (Pas une action du serveur : elles passent l'une après
 * l'autre, alors que chaque lettre doit pouvoir annuler la question d'avant.)
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });

  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const ideas = slugIdeas(slug, request.nextUrl.searchParams.get("pays") ?? "");
  const supabase = await createClient();
  // Sa propre adresse reste libre pour lui.
  const { data, error } = await supabase.from("stores").select("slug").in("slug", [slug, ...ideas]).neq("owner_id", user.id);
  if (error) return new Response(null, { status: 503 });

  const taken = new Set(data.map((store) => store.slug as string));
  const problem = slugError(slug) ?? (taken.has(slug) ? "Cette adresse est déjà prise." : null);
  const answer: AddressCheck = problem ? { free: false, problem, suggestion: ideas.find((idea) => !taken.has(idea)) } : { free: true };
  return Response.json(answer);
}
