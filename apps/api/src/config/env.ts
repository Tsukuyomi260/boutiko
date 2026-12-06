/**
 * Variables d'environnement de l'API, validées au démarrage.
 * Une variable manquante arrête l'application avec un message clair
 * plutôt que de provoquer des erreurs obscures plus tard.
 */
export type Env = {
  PORT: number;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_SECRET_KEY: string;
  WEB_ORIGINS: string[];
  ROOT_DOMAIN: string;
};

export function validateEnv(raw: Record<string, unknown>): Env {
  const missing: string[] = [];
  const str = (key: string, fallback?: string): string => {
    const value = raw[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (fallback !== undefined) return fallback;
    missing.push(key);
    return '';
  };

  const env: Env = {
    PORT: Number(str('PORT', '4000')),
    SUPABASE_URL: str('SUPABASE_URL').replace(/\/+$/, ''),
    SUPABASE_PUBLISHABLE_KEY: str('SUPABASE_PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: str('SUPABASE_SECRET_KEY'),
    WEB_ORIGINS: str('WEB_ORIGINS', 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    ROOT_DOMAIN: str('ROOT_DOMAIN', 'boutiko.org'),
  };

  if (missing.length > 0) {
    throw new Error(
      `Variables d'environnement manquantes : ${missing.join(', ')} (voir apps/api/.env.example)`,
    );
  }
  return env;
}
