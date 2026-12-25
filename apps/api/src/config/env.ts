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
  /** SasPay : sandbox par défaut. Live : https://api.saspay.me/api/v1 */
  SASPAY_API_URL: string;
  /** Clé secrète SasPay (sk_test_… ou sk_live_…). Vide = paiement désactivé. */
  SASPAY_SECRET_KEY: string;
  /** Secret de signature des webhooks SasPay. */
  SASPAY_WEBHOOK_SECRET: string;
  /** Secret partagé avec l'app web : seules ses requêtes peuvent créer un paiement. */
  INTERNAL_API_SECRET: string;
  /** Clé API Resend pour les e-mails de commande. Vide = pas d'e-mail. */
  RESEND_API_KEY: string;
  EMAIL_FROM: string;
  DOWNLOAD_LINK_TTL_SECONDS: number;
  /** Bot Telegram des notifications (jeton BotFather). Vide = notifications Telegram désactivées. */
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_BOT_USERNAME: string;
  /** Secret vérifié sur chaque appel du webhook Telegram. */
  TELEGRAM_WEBHOOK_SECRET: string;
  /** Chat de l'administrateur : alertes de demandes de retrait. */
  TELEGRAM_ADMIN_CHAT_ID: string;
  /** Adresse publique de cette API (webhooks Telegram et Money Fusion). */
  PUBLIC_API_URL: string;
  /** Lien API Money Fusion (secret, propre au compte). Vide = Money Fusion désactivé. */
  MONEYFUSION_API_URL: string;
  /**
   * Prestataire essayé en premier : « auto » (défaut, choisi réseau par réseau), ou
   * « saspay » / « moneyfusion » pour le forcer partout (interrupteur d'urgence, sans déploiement).
   * L'autre prend toujours le relais s'il est en panne.
   */
  PAYMENT_PRIMARY: 'auto' | 'moneyfusion' | 'saspay';
  /** Proxy à IP fixe pour Money Fusion (http://utilisateur:motdepasse@hote:port). Vide = appel direct. */
  MONEYFUSION_PROXY_URL: string;
};

function paymentPrimary(value: string): Env['PAYMENT_PRIMARY'] {
  const v = value.toLowerCase();
  return v === 'saspay' || v === 'moneyfusion' ? v : 'auto';
}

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
    ROOT_DOMAIN: str('ROOT_DOMAIN', 'boutiko.site'),
    SASPAY_API_URL: str('SASPAY_API_URL', 'https://sandbox-api.saspay.me/api/v1').replace(/\/+$/, ''),
    SASPAY_SECRET_KEY: str('SASPAY_SECRET_KEY', ''),
    SASPAY_WEBHOOK_SECRET: str('SASPAY_WEBHOOK_SECRET', ''),
    INTERNAL_API_SECRET: str('INTERNAL_API_SECRET', ''),
    RESEND_API_KEY: str('RESEND_API_KEY', ''),
    EMAIL_FROM: str('EMAIL_FROM', 'Boutiko <commandes@boutiko.site>'),
    DOWNLOAD_LINK_TTL_SECONDS: Number(str('DOWNLOAD_LINK_TTL_SECONDS', '300')),
    TELEGRAM_BOT_TOKEN: str('TELEGRAM_BOT_TOKEN', ''),
    TELEGRAM_BOT_USERNAME: str('TELEGRAM_BOT_USERNAME', 'Boutikobot').replace(/^@/, ''),
    TELEGRAM_WEBHOOK_SECRET: str('TELEGRAM_WEBHOOK_SECRET', ''),
    TELEGRAM_ADMIN_CHAT_ID: str('TELEGRAM_ADMIN_CHAT_ID', ''),
    PUBLIC_API_URL: str('PUBLIC_API_URL', 'https://boutiko-api.onrender.com').replace(/\/+$/, ''),
    MONEYFUSION_API_URL: str('MONEYFUSION_API_URL', ''),
    PAYMENT_PRIMARY: paymentPrimary(str('PAYMENT_PRIMARY', 'auto')),
    MONEYFUSION_PROXY_URL: str('MONEYFUSION_PROXY_URL', ''),
  };

  if (env.MONEYFUSION_PROXY_URL && !/^https?:\/\/[^\s]+$/.test(env.MONEYFUSION_PROXY_URL)) {
    throw new Error('MONEYFUSION_PROXY_URL doit être de la forme http://utilisateur:motdepasse@hote:port.');
  }

  if (env.MONEYFUSION_API_URL && !env.MONEYFUSION_API_URL.startsWith('https://')) {
    throw new Error('MONEYFUSION_API_URL doit être une adresse https (lien API copié depuis Money Fusion).');
  }

  // Clé live sur l'adresse sandbox (ou l'inverse) : refus net, pour ne jamais mélanger.
  if (env.SASPAY_SECRET_KEY) {
    const live = env.SASPAY_SECRET_KEY.startsWith('sk_live_');
    const liveUrl = !env.SASPAY_API_URL.includes('sandbox');
    if (live !== liveUrl) {
      throw new Error(
        "SASPAY_SECRET_KEY et SASPAY_API_URL ne correspondent pas (clé live avec URL sandbox, ou l'inverse).",
      );
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Variables d'environnement manquantes : ${missing.join(', ')} (voir apps/api/.env.example)`,
    );
  }
  return env;
}
