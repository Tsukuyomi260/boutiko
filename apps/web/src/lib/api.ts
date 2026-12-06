import "server-only";

/**
 * Appels de l'app web vers l'API NestJS, côté serveur uniquement.
 * L'en-tête X-Internal-Secret prouve que la requête vient de notre serveur.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function baseUrl() {
  const url = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL;
  if (!url) throw new ApiError("Le paiement est momentanément indisponible.", 503);
  return url.replace(/\/+$/, "");
}

/** token : jeton de session du vendeur, pour les routes réservées aux connectés. */
export async function api<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown; token?: string } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Secret": process.env.INTERNAL_API_SECRET ?? "",
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError("Connexion impossible. Vérifiez votre réseau puis réessayez.", 503);
  }
  const json = (await res.json().catch(() => null)) as (T & { message?: unknown }) | null;
  if (!res.ok) {
    const m = json?.message;
    const message = typeof m === "string" ? m : Array.isArray(m) ? String(m[0]) : "Une erreur est survenue. Réessayez.";
    throw new ApiError(message, res.status);
  }
  return json as T;
}
