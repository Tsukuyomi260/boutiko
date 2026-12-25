/** Commission Boutiko par défaut (table fee_rules, règle « Standard »). 100 bps = 1 %. */
export const COMMISSION_BPS = 1000;

/** Part prélevée par Boutiko, arrondie comme en base (public.compute_fee). */
export const commissionOn = (amount: number) => Math.floor((amount * COMMISSION_BPS + 5000) / 10000);

/** Ce que le vendeur reçoit pour une vente, commission déduite. */
export const netOf = (amount: number) => amount - commissionOn(amount);
