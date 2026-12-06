function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name} (voir apps/web/.env.example)`);
  }
  return value;
}

/**
 * Lu à l'appel, pas au chargement du module : le build ne plante pas si une
 * variable manque, l'erreur n'apparaît qu'à l'usage.
 * Accès statiques à process.env : Next les remplace à la compilation
 * (les variables NEXT_PUBLIC_* doivent donc exister AVANT le build).
 */
export function supabaseEnv() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    key: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  };
}
