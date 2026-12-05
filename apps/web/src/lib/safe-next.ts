/**
 * N'accepte que des chemins internes (« /dashboard/... »),
 * pour éviter qu'un lien piégé renvoie l'utilisateur vers un autre site.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/dashboard";
  }
  return next;
}
