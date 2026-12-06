-- Paiement SasPay : accès acheteur, motif d'échec, suivi des vérifications.

-- Lien d'accès de l'acheteur (page de remerciement, e-mail) : secret par commande.
alter table public.orders add column if not exists access_token text not null
  default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''));
create unique index if not exists orders_access_token_uniq on public.orders (access_token);

-- Paiement : motif d'échec normalisé, réseau Mobile Money, dernière vérification chez le fournisseur.
alter table public.payments add column if not exists failure_code text;
alter table public.payments add column if not exists network text;
alter table public.payments add column if not exists last_checked_at timestamptz;
alter table public.payments add column if not exists notified_at timestamptz;

-- Le jeton d'accès ne doit pas être lisible par le vendeur via l'API publique.
revoke select on public.orders from authenticated;
grant select (id, number, store_id, customer_id, status, currency, subtotal_amount, discount_amount, total_amount,
  fee_amount, net_amount, promo_code_id, country, tracking, paid_at, released_at, created_at, updated_at)
  on public.orders to authenticated;
