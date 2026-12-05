-- =====================================================================
-- Boutiko — migration initiale
-- Schéma : comptes, boutiques, produits, commandes, paiements,
--          ledger en partie double, retraits, accès acheteurs, stockage.
--
-- À exécuter UNE fois dans Supabase → SQL Editor, sur un projet vide.
-- Le script est transactionnel : en cas d'erreur, rien n'est appliqué.
--
-- Conventions
--   • Montants : bigint en unités minimales de la devise
--     (XOF/XAF : 1 = 1 F CFA ; EUR/USD : 1 = 1 centime).
--   • Ledger : chaque transaction est équilibrée (somme des écritures = 0).
--     Débit = montant positif, crédit = montant négatif.
--     Les écritures sont immuables (pas d'UPDATE ni de DELETE).
--   • Écritures sensibles (ventes, ledger, paiements) : uniquement via
--     la clé secrète côté serveur ou via des fonctions contrôlées.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------
create type public.app_role            as enum ('user', 'admin');
create type public.store_status        as enum ('active', 'suspended', 'closed');
create type public.member_role         as enum ('owner', 'admin', 'editor');
create type public.product_type        as enum ('file', 'course', 'service');
create type public.product_status      as enum ('draft', 'published', 'archived');
create type public.promo_type          as enum ('percent', 'fixed');
create type public.order_status        as enum ('pending', 'paid', 'failed', 'canceled', 'refunded');
create type public.payment_status      as enum ('pending', 'succeeded', 'failed', 'canceled', 'refunded');
create type public.payment_method      as enum ('mobile_money', 'card', 'other');
create type public.payout_method       as enum ('mobile_money', 'bank');
create type public.payout_status       as enum ('requested', 'approved', 'processing', 'paid', 'rejected', 'canceled');
create type public.ledger_account_kind as enum (
  'provider_clearing',       -- argent détenu chez l'agrégateur de paiement (actif)
  'platform_revenue',        -- commissions Boutiko
  'seller_pending',          -- ventes du vendeur, pas encore disponibles
  'seller_available',        -- solde retirable du vendeur
  'seller_payout_reserved'   -- montant bloqué par une demande de retrait
);
create type public.ledger_tx_kind as enum (
  'sale', 'release', 'payout_request', 'payout_paid', 'payout_rejected', 'refund', 'adjustment'
);

-- ---------------------------------------------------------------------
-- 2. Utilitaires
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Référentiels
-- ---------------------------------------------------------------------
create table public.currencies (
  code        text primary key check (code ~ '^[A-Z]{3}$'),
  name        text not null,
  minor_unit  smallint not null check (minor_unit between 0 and 3)
);

insert into public.currencies (code, name, minor_unit) values
  ('XOF', 'Franc CFA (BCEAO)', 0),
  ('XAF', 'Franc CFA (BEAC)', 0),
  ('GNF', 'Franc guinéen', 0),
  ('CDF', 'Franc congolais', 2),
  ('NGN', 'Naira', 2),
  ('GHS', 'Cedi', 2),
  ('EUR', 'Euro', 2),
  ('USD', 'Dollar US', 2);

-- Règles de commission. Une règle par défaut ; surcharge possible par boutique.
create table public.fee_rules (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  percent_bps  integer not null check (percent_bps between 0 and 5000), -- 100 bps = 1 %
  tiers        jsonb,            -- réservé : barème dégressif par volume (post-MVP)
  is_default   boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index fee_rules_one_default on public.fee_rules (is_default) where is_default;

-- Taux provisoire : 10 %. Modifiable à tout moment (UPDATE percent_bps).
insert into public.fee_rules (name, percent_bps, is_default) values ('Standard', 1000, true);

-- ---------------------------------------------------------------------
-- 4. Comptes utilisateurs
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  avatar_url  text,
  locale      text not null default 'fr' check (locale in ('fr', 'en')),
  role        public.app_role not null default 'user',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Création automatique du profil à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    new.phone
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Garde l'e-mail du profil synchronisé
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------
-- 5. Boutiques
-- ---------------------------------------------------------------------
create table public.stores (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles (id) on delete restrict,
  slug              text not null unique
                    check (
                      slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
                      and slug !~ '--'
                      and slug <> all (array[
                        'www','app','api','admin','dashboard','mail','email','smtp','ftp',
                        'support','help','aide','blog','docs','status','cdn','assets','static',
                        'media','img','boutiko','checkout','pay','paiement','secure','login',
                        'auth','account','compte','store','shop','boutique','test','dev','staging'
                      ])
                    ),
  name              text not null check (char_length(name) between 2 and 80),
  description       text check (char_length(description) <= 2000),
  logo_url          text,
  accent_color      text not null default '#048263' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  currency          text not null default 'XOF' references public.currencies (code),
  country           text check (country ~ '^[A-Z]{2}$'),
  locale            text not null default 'fr' check (locale in ('fr', 'en')),
  support_email     text,
  social_links      jsonb not null default '{}'::jsonb,
  status            public.store_status not null default 'active',
  custom_domain     text unique,            -- post-MVP
  fee_rule_id       uuid references public.fee_rules (id),  -- null = règle par défaut
  payout_hold_days  integer not null default 0 check (payout_hold_days between 0 and 60),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index stores_owner_idx on public.stores (owner_id);
create trigger stores_updated_at before update on public.stores
  for each row execute function public.set_updated_at();

create table public.store_members (
  store_id    uuid not null references public.stores (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role        public.member_role not null,
  created_at  timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index store_members_user_idx on public.store_members (user_id);

-- Le créateur devient automatiquement propriétaire
create or replace function public.handle_new_store()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.store_members (store_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end;
$$;

create trigger on_store_created
  after insert on public.stores
  for each row execute function public.handle_new_store();

-- ---------------------------------------------------------------------
-- 6. Fonctions d'autorisation (utilisées par la RLS)
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.is_store_member(
  p_store_id uuid,
  p_roles public.member_role[] default array['owner', 'admin', 'editor']::public.member_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store_id
      and user_id = (select auth.uid())
      and role = any (p_roles)
  );
$$;

-- ---------------------------------------------------------------------
-- 7. Produits
-- ---------------------------------------------------------------------
create table public.products (
  id                     uuid primary key default gen_random_uuid(),
  store_id               uuid not null references public.stores (id) on delete cascade,
  type                   public.product_type not null,
  status                 public.product_status not null default 'draft',
  name                   text not null check (char_length(name) between 2 and 140),
  slug                   text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,98}[a-z0-9]$|^[a-z0-9]$'),
  summary                text check (char_length(summary) <= 300),
  description            text,
  cover_url              text,
  price_amount           bigint not null default 0 check (price_amount >= 0),
  compare_at_amount      bigint check (compare_at_amount is null or compare_at_amount >= 0),
  currency               text not null references public.currencies (code),
  external_url           text,          -- service : lien de réservation (Calendly…)
  delivery_instructions  text,          -- message affiché à l'acheteur après paiement
  position               integer not null default 0,
  published_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (store_id, slug)
);
create index products_store_status_idx on public.products (store_id, status, position);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- Fichiers livrés (bucket privé "product-files", chemin "<store_id>/<product_id>/<fichier>")
create table public.product_files (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products (id) on delete cascade,
  store_id      uuid not null references public.stores (id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null,
  mime_type     text,
  size_bytes    bigint check (size_bytes >= 0),
  watermark     boolean not null default true,   -- filigrane e-mail acheteur (PDF)
  position      integer not null default 0,
  created_at    timestamptz not null default now()
);
create index product_files_product_idx on public.product_files (product_id, position);

-- Formations : modules → leçons
create table public.course_modules (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  store_id    uuid not null references public.stores (id) on delete cascade,
  title       text not null,
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index course_modules_product_idx on public.course_modules (product_id, position);
create trigger course_modules_updated_at before update on public.course_modules
  for each row execute function public.set_updated_at();

create table public.course_lessons (
  id                  uuid primary key default gen_random_uuid(),
  module_id           uuid not null references public.course_modules (id) on delete cascade,
  product_id          uuid not null references public.products (id) on delete cascade,
  store_id            uuid not null references public.stores (id) on delete cascade,
  title               text not null,
  content             text,          -- texte de la leçon
  video_url           text,          -- lien YouTube / Vimeo
  video_storage_path  text,          -- ou vidéo uploadée (bucket privé)
  duration_seconds    integer check (duration_seconds >= 0),
  is_preview          boolean not null default false,  -- leçon gratuite visible avant achat
  position            integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index course_lessons_module_idx on public.course_lessons (module_id, position);
create trigger course_lessons_updated_at before update on public.course_lessons
  for each row execute function public.set_updated_at();

-- Codes promo
create table public.promo_codes (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete cascade,
  code        text not null check (code ~ '^[A-Z0-9_-]{3,32}$'),
  type        public.promo_type not null,
  value       bigint not null check (value > 0),   -- percent : 1–100 ; fixed : unités minimales
  currency    text references public.currencies (code),  -- requis si fixed
  product_id  uuid references public.products (id) on delete cascade,  -- null = toute la boutique
  max_uses    integer check (max_uses > 0),
  used_count  integer not null default 0,
  starts_at   timestamptz,
  ends_at     timestamptz,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (store_id, code),
  check (type <> 'percent' or value between 1 and 100),
  check (type <> 'fixed' or currency is not null)
);
create trigger promo_codes_updated_at before update on public.promo_codes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 8. Clients, commandes, paiements
-- ---------------------------------------------------------------------
create table public.customers (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete cascade,
  email       text not null,
  full_name   text,
  phone       text,
  country     text check (country ~ '^[A-Z]{2}$'),
  created_at  timestamptz not null default now()
);
create unique index customers_store_email_uniq on public.customers (store_id, lower(email));

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  number           bigint generated always as identity unique,
  store_id         uuid not null references public.stores (id) on delete restrict,
  customer_id      uuid not null references public.customers (id) on delete restrict,
  status           public.order_status not null default 'pending',
  currency         text not null references public.currencies (code),
  subtotal_amount  bigint not null check (subtotal_amount >= 0),
  discount_amount  bigint not null default 0 check (discount_amount >= 0),
  total_amount     bigint not null check (total_amount >= 0),
  fee_amount       bigint check (fee_amount >= 0),   -- commission Boutiko, figée au paiement
  net_amount       bigint check (net_amount >= 0),   -- part vendeur, figée au paiement
  promo_code_id    uuid references public.promo_codes (id) on delete set null,
  country          text check (country ~ '^[A-Z]{2}$'),
  tracking         jsonb not null default '{}'::jsonb,  -- utm, fbclid… (pixels post-MVP)
  paid_at          timestamptz,
  released_at      timestamptz,   -- fonds passés en solde disponible
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (total_amount = subtotal_amount - discount_amount)
);
create index orders_store_created_idx on public.orders (store_id, created_at desc);
create index orders_store_status_idx on public.orders (store_id, status);
create index orders_customer_idx on public.orders (customer_id);
create index orders_release_due_idx on public.orders (paid_at) where status = 'paid' and released_at is null;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid not null references public.products (id) on delete restrict,
  product_name  text not null,   -- figé au moment de l'achat
  unit_amount   bigint not null check (unit_amount >= 0),
  quantity      integer not null default 1 check (quantity > 0),
  unique (order_id, product_id)
);
create index order_items_product_idx on public.order_items (product_id);

-- Paiements : un ordre peut avoir plusieurs tentatives
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete restrict,
  store_id            uuid not null references public.stores (id) on delete restrict,
  provider            text not null,            -- 'fedapay', 'kkiapay', 'paystack'…
  provider_reference  text,                     -- id de transaction chez le fournisseur
  method              public.payment_method,
  operator            text,                     -- 'orange', 'mtn', 'moov', 'wave', 'visa'…
  amount              bigint not null check (amount >= 0),
  currency            text not null references public.currencies (code),
  status              public.payment_status not null default 'pending',
  failure_reason      text,
  raw                 jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (provider, provider_reference)
);
create index payments_order_idx on public.payments (order_id);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Webhooks reçus : stockés avant traitement (idempotence + rejouabilité)
create table public.webhook_events (
  id               uuid primary key default gen_random_uuid(),
  provider         text not null,
  event_id         text not null,
  event_type       text,
  payload          jsonb not null,
  signature_valid  boolean not null,
  attempts         integer not null default 0,
  last_error       text,
  received_at      timestamptz not null default now(),
  processed_at     timestamptz,
  unique (provider, event_id)
);
create index webhook_events_unprocessed_idx on public.webhook_events (received_at) where processed_at is null;

-- ---------------------------------------------------------------------
-- 9. Accès acheteurs ("Mes achats") et téléchargements
-- ---------------------------------------------------------------------
create table public.entitlements (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete cascade,
  order_id     uuid not null references public.orders (id) on delete cascade,
  customer_id  uuid not null references public.customers (id) on delete cascade,
  email        text not null,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (order_id, product_id)
);
create index entitlements_email_idx on public.entitlements (lower(email));
create index entitlements_product_idx on public.entitlements (product_id);

create table public.download_events (
  id               uuid primary key default gen_random_uuid(),
  entitlement_id   uuid not null references public.entitlements (id) on delete cascade,
  product_file_id  uuid references public.product_files (id) on delete set null,
  ip               inet,
  user_agent       text,
  created_at       timestamptz not null default now()
);
create index download_events_entitlement_idx on public.download_events (entitlement_id, created_at desc);

-- ---------------------------------------------------------------------
-- 10. Ledger (partie double, immuable)
-- ---------------------------------------------------------------------
create table public.ledger_accounts (
  id          uuid primary key default gen_random_uuid(),
  kind        public.ledger_account_kind not null,
  store_id    uuid references public.stores (id) on delete restrict,
  currency    text not null references public.currencies (code),
  created_at  timestamptz not null default now(),
  unique nulls not distinct (kind, store_id, currency),
  check (
    (kind in ('provider_clearing', 'platform_revenue') and store_id is null)
    or (kind not in ('provider_clearing', 'platform_revenue') and store_id is not null)
  )
);

create table public.ledger_transactions (
  id               uuid primary key default gen_random_uuid(),
  kind             public.ledger_tx_kind not null,
  currency         text not null references public.currencies (code),
  reference_type   text,          -- 'order', 'payout'…
  reference_id     uuid,
  idempotency_key  text not null unique,
  memo             text,
  created_at       timestamptz not null default now()
);
create index ledger_transactions_ref_idx on public.ledger_transactions (reference_type, reference_id);

create table public.ledger_entries (
  id              bigint generated always as identity primary key,
  transaction_id  uuid not null references public.ledger_transactions (id) on delete restrict,
  account_id      uuid not null references public.ledger_accounts (id) on delete restrict,
  amount          bigint not null check (amount <> 0),   -- débit > 0, crédit < 0
  created_at      timestamptz not null default now()
);
create index ledger_entries_account_idx on public.ledger_entries (account_id);
create index ledger_entries_tx_idx on public.ledger_entries (transaction_id);

-- Immuabilité : corrections uniquement par une transaction inverse
create or replace function public.ledger_forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Le ledger est immuable : % interdit sur %', tg_op, tg_table_name;
end;
$$;

create trigger ledger_transactions_immutable before update or delete on public.ledger_transactions
  for each row execute function public.ledger_forbid_mutation();
create trigger ledger_entries_immutable before update or delete on public.ledger_entries
  for each row execute function public.ledger_forbid_mutation();

-- Renvoie (et crée au besoin) un compte du ledger
create or replace function public.ledger_account(
  p_kind public.ledger_account_kind,
  p_store_id uuid,
  p_currency text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.ledger_accounts (kind, store_id, currency)
  values (p_kind, p_store_id, p_currency)
  on conflict (kind, store_id, currency) do nothing;

  select id into v_id
  from public.ledger_accounts
  where kind = p_kind and store_id is not distinct from p_store_id and currency = p_currency;

  return v_id;
end;
$$;

-- Solde d'un compte, côté "naturel" (positif = argent présent)
create or replace function public.ledger_balance(p_account_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select case a.kind
           when 'provider_clearing' then coalesce(sum(e.amount), 0)    -- actif : solde débiteur
           else coalesce(-sum(e.amount), 0)                             -- passif/produit : solde créditeur
         end::bigint
  from public.ledger_accounts a
  left join public.ledger_entries e on e.account_id = a.id
  where a.id = p_account_id
  group by a.kind;
$$;

-- Écrit une transaction équilibrée. Idempotent via idempotency_key.
-- p_entries : [{"account": "<uuid>", "amount": 1234}, ...]
create or replace function public.ledger_post(
  p_kind public.ledger_tx_kind,
  p_reference_type text,
  p_reference_id uuid,
  p_idempotency_key text,
  p_entries jsonb,
  p_memo text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id        uuid;
  v_sum       numeric;
  v_ncur      integer;
  v_currency  text;
  v_missing   integer;
  v_count     integer;
begin
  select id into v_id from public.ledger_transactions where idempotency_key = p_idempotency_key;
  if found then
    return v_id;
  end if;

  select coalesce(sum((x ->> 'amount')::bigint), 0),
         count(distinct a.currency),
         min(a.currency),
         count(*) filter (where a.id is null),
         count(*) filter (where (x ->> 'amount')::bigint <> 0)
    into v_sum, v_ncur, v_currency, v_missing, v_count
  from jsonb_array_elements(p_entries) x
  left join public.ledger_accounts a on a.id = (x ->> 'account')::uuid;

  if v_missing > 0 then
    raise exception 'ledger_post: compte inconnu';
  end if;
  if v_sum <> 0 then
    raise exception 'ledger_post: transaction déséquilibrée (somme = %)', v_sum;
  end if;
  if v_ncur <> 1 then
    raise exception 'ledger_post: une transaction doit porter sur une seule devise';
  end if;
  if v_count < 2 then
    raise exception 'ledger_post: au moins deux écritures non nulles sont requises';
  end if;

  insert into public.ledger_transactions (kind, currency, reference_type, reference_id, idempotency_key, memo)
  values (p_kind, v_currency, p_reference_type, p_reference_id, p_idempotency_key, p_memo)
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    -- Course concurrente : l'autre appel a déjà écrit la transaction
    select id into v_id from public.ledger_transactions where idempotency_key = p_idempotency_key;
    return v_id;
  end if;

  insert into public.ledger_entries (transaction_id, account_id, amount)
  select v_id, (x ->> 'account')::uuid, (x ->> 'amount')::bigint
  from jsonb_array_elements(p_entries) x
  where (x ->> 'amount')::bigint <> 0;

  return v_id;
end;
$$;

-- Soldes vendeur par boutique et devise
create view public.store_balances
with (security_invoker = true)
as
select
  a.store_id,
  a.currency,
  coalesce(-sum(e.amount) filter (where a.kind = 'seller_pending'), 0)::bigint          as pending_amount,
  coalesce(-sum(e.amount) filter (where a.kind = 'seller_available'), 0)::bigint        as available_amount,
  coalesce(-sum(e.amount) filter (where a.kind = 'seller_payout_reserved'), 0)::bigint  as reserved_amount
from public.ledger_accounts a
left join public.ledger_entries e on e.account_id = a.id
where a.store_id is not null
group by a.store_id, a.currency;

-- ---------------------------------------------------------------------
-- 11. Commission, vente, libération des fonds
-- ---------------------------------------------------------------------
create or replace function public.compute_fee(p_store_id uuid, p_amount bigint)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_bps integer;
begin
  select r.percent_bps into v_bps
  from public.stores s
  join public.fee_rules r on r.id = s.fee_rule_id
  where s.id = p_store_id;

  if v_bps is null then
    select percent_bps into v_bps from public.fee_rules where is_default;
  end if;

  -- Arrondi au plus proche (unités minimales)
  return ((p_amount * coalesce(v_bps, 0)) + 5000) / 10000;
end;
$$;

-- Passe les fonds d'une commande payée de "en attente" à "disponible"
create or replace function public.release_order_funds(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.status <> 'paid' or o.released_at is not null then
    return;
  end if;

  if coalesce(o.net_amount, 0) > 0 then
    perform public.ledger_post(
      'release', 'order', o.id, 'release:' || o.id,
      jsonb_build_array(
        jsonb_build_object('account', public.ledger_account('seller_pending', o.store_id, o.currency), 'amount', o.net_amount),
        jsonb_build_object('account', public.ledger_account('seller_available', o.store_id, o.currency), 'amount', -o.net_amount)
      )
    );
  end if;

  update public.orders set released_at = now() where id = o.id;
end;
$$;

-- Enregistre une vente confirmée (appelée par le serveur après webhook vérifié).
-- Idempotente : un 2e appel sur une commande déjà payée ne fait rien.
create or replace function public.record_sale(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o       public.orders%rowtype;
  v_fee   bigint;
  v_net   bigint;
  v_hold  integer;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'record_sale: commande % introuvable', p_order_id;
  end if;
  if o.status = 'paid' then
    return;
  end if;
  if o.status not in ('pending', 'failed', 'canceled') then
    raise exception 'record_sale: commande % au statut %', p_order_id, o.status;
  end if;

  v_fee := public.compute_fee(o.store_id, o.total_amount);
  v_net := o.total_amount - v_fee;

  update public.orders
     set status = 'paid', paid_at = now(), fee_amount = v_fee, net_amount = v_net
   where id = o.id;

  if o.total_amount > 0 then
    perform public.ledger_post(
      'sale', 'order', o.id, 'sale:' || o.id,
      jsonb_build_array(
        jsonb_build_object('account', public.ledger_account('provider_clearing', null, o.currency), 'amount', o.total_amount),
        jsonb_build_object('account', public.ledger_account('seller_pending', o.store_id, o.currency), 'amount', -v_net),
        jsonb_build_object('account', public.ledger_account('platform_revenue', null, o.currency), 'amount', -v_fee)
      )
    );
  end if;

  insert into public.entitlements (store_id, product_id, order_id, customer_id, email)
  select o.store_id, oi.product_id, o.id, o.customer_id, c.email
  from public.order_items oi
  join public.customers c on c.id = o.customer_id
  where oi.order_id = o.id
  on conflict (order_id, product_id) do nothing;

  if o.promo_code_id is not null then
    update public.promo_codes set used_count = used_count + 1 where id = o.promo_code_id;
  end if;

  select payout_hold_days into v_hold from public.stores where id = o.store_id;
  if coalesce(v_hold, 0) = 0 then
    perform public.release_order_funds(o.id);
  end if;
end;
$$;

-- À planifier (pg_cron, toutes les heures) quand payout_hold_days > 0
create or replace function public.release_due_funds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select o.id
    from public.orders o
    join public.stores s on s.id = o.store_id
    where o.status = 'paid'
      and o.released_at is null
      and o.paid_at + make_interval(days => s.payout_hold_days) <= now()
  loop
    perform public.release_order_funds(r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 12. Retraits
-- ---------------------------------------------------------------------
create table public.payouts (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null references public.stores (id) on delete restrict,
  requested_by        uuid not null references public.profiles (id),
  amount              bigint not null check (amount > 0),
  currency            text not null references public.currencies (code),
  method              public.payout_method not null,
  destination         jsonb not null,   -- {operator, phone, holder_name} ou {bank_name, iban, holder_name}
  status              public.payout_status not null default 'requested',
  provider_reference  text,
  rejection_reason    text,
  reviewed_by         uuid references public.profiles (id),
  reviewed_at         timestamptz,
  paid_at             timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index payouts_store_idx on public.payouts (store_id, created_at desc);
create index payouts_status_idx on public.payouts (status, created_at);
create trigger payouts_updated_at before update on public.payouts
  for each row execute function public.set_updated_at();

-- Demande de retrait (propriétaire de la boutique). Bloque le montant.
create or replace function public.request_payout(
  p_store_id uuid,
  p_amount bigint,
  p_currency text,
  p_method public.payout_method,
  p_destination jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account  uuid;
  v_balance  bigint;
  v_id       uuid;
begin
  if not public.is_store_member(p_store_id, array['owner']::public.member_role[]) then
    raise exception 'Seul le propriétaire de la boutique peut demander un retrait.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Le montant du retrait doit être positif.';
  end if;
  if exists (select 1 from public.stores where id = p_store_id and status <> 'active') then
    raise exception 'Cette boutique ne peut pas effectuer de retrait pour le moment.';
  end if;

  v_account := public.ledger_account('seller_available', p_store_id, p_currency);
  -- Verrou : empêche deux retraits simultanés de dépasser le solde
  perform 1 from public.ledger_accounts where id = v_account for update;
  v_balance := public.ledger_balance(v_account);

  if v_balance < p_amount then
    raise exception 'Solde insuffisant.';
  end if;

  insert into public.payouts (store_id, requested_by, amount, currency, method, destination)
  values (p_store_id, (select auth.uid()), p_amount, p_currency, p_method, p_destination)
  returning id into v_id;

  perform public.ledger_post(
    'payout_request', 'payout', v_id, 'payout_request:' || v_id,
    jsonb_build_array(
      jsonb_build_object('account', v_account, 'amount', p_amount),
      jsonb_build_object('account', public.ledger_account('seller_payout_reserved', p_store_id, p_currency), 'amount', -p_amount)
    )
  );

  return v_id;
end;
$$;

-- Admin : valider (avant envoi de l'argent)
create or replace function public.admin_approve_payout(p_payout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Action réservée aux administrateurs.' using errcode = '42501';
  end if;
  update public.payouts
     set status = 'approved', reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_payout_id and status = 'requested';
  if not found then
    raise exception 'Retrait introuvable ou déjà traité.';
  end if;
end;
$$;

-- Admin : marquer comme payé (l'argent est sorti)
create or replace function public.admin_mark_payout_paid(p_payout_id uuid, p_provider_reference text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payouts%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Action réservée aux administrateurs.' using errcode = '42501';
  end if;

  select * into p from public.payouts where id = p_payout_id for update;
  if not found or p.status not in ('requested', 'approved', 'processing') then
    raise exception 'Retrait introuvable ou déjà traité.';
  end if;

  perform public.ledger_post(
    'payout_paid', 'payout', p.id, 'payout_paid:' || p.id,
    jsonb_build_array(
      jsonb_build_object('account', public.ledger_account('seller_payout_reserved', p.store_id, p.currency), 'amount', p.amount),
      jsonb_build_object('account', public.ledger_account('provider_clearing', null, p.currency), 'amount', -p.amount)
    )
  );

  update public.payouts
     set status = 'paid', paid_at = now(), provider_reference = p_provider_reference,
         reviewed_by = coalesce(reviewed_by, (select auth.uid())), reviewed_at = coalesce(reviewed_at, now())
   where id = p.id;
end;
$$;

-- Admin : refuser (le montant revient dans le solde disponible)
create or replace function public.admin_reject_payout(p_payout_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payouts%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Action réservée aux administrateurs.' using errcode = '42501';
  end if;

  select * into p from public.payouts where id = p_payout_id for update;
  if not found or p.status not in ('requested', 'approved', 'processing') then
    raise exception 'Retrait introuvable ou déjà traité.';
  end if;

  perform public.ledger_post(
    'payout_rejected', 'payout', p.id, 'payout_rejected:' || p.id,
    jsonb_build_array(
      jsonb_build_object('account', public.ledger_account('seller_payout_reserved', p.store_id, p.currency), 'amount', p.amount),
      jsonb_build_object('account', public.ledger_account('seller_available', p.store_id, p.currency), 'amount', -p.amount)
    )
  );

  update public.payouts
     set status = 'rejected', rejection_reason = p_reason,
         reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p.id;
end;
$$;

-- ---------------------------------------------------------------------
-- 13. Droits : on retire tout aux rôles clients, puis on accorde le strict nécessaire.
--     (service_role — la clé secrète côté serveur — garde un accès complet.)
-- ---------------------------------------------------------------------
revoke all on table
  public.currencies, public.fee_rules, public.profiles, public.stores, public.store_members,
  public.products, public.product_files, public.course_modules, public.course_lessons,
  public.promo_codes, public.customers, public.orders, public.order_items, public.payments,
  public.webhook_events, public.entitlements, public.download_events,
  public.ledger_accounts, public.ledger_transactions, public.ledger_entries,
  public.payouts, public.store_balances
from anon, authenticated;

grant select on public.currencies to anon, authenticated;
grant select on public.fee_rules to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, locale) on public.profiles to authenticated;

grant select on public.stores to anon, authenticated;
grant insert (owner_id, slug, name, description, logo_url, accent_color, currency, country, locale, support_email, social_links)
  on public.stores to authenticated;
grant update (slug, name, description, logo_url, accent_color, currency, country, locale, support_email, social_links)
  on public.stores to authenticated;

grant select on public.store_members to authenticated;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_files, public.course_modules, public.course_lessons to authenticated;
grant select, insert, delete on public.promo_codes to authenticated;
grant update (code, type, value, currency, product_id, max_uses, starts_at, ends_at, active)
  on public.promo_codes to authenticated;

grant select on public.customers, public.orders, public.order_items, public.payments to authenticated;
grant select on public.entitlements to authenticated;
grant select on public.ledger_accounts, public.ledger_transactions, public.ledger_entries, public.store_balances to authenticated;
grant select on public.payouts to authenticated;
-- webhook_events, download_events : serveur uniquement (aucun droit client)

-- Fonctions : exécution fermée par défaut
revoke execute on function
  public.ledger_account(public.ledger_account_kind, uuid, text),
  public.ledger_balance(uuid),
  public.ledger_post(public.ledger_tx_kind, text, uuid, text, jsonb, text),
  public.compute_fee(uuid, bigint),
  public.record_sale(uuid),
  public.release_order_funds(uuid),
  public.release_due_funds(),
  public.handle_new_user(),
  public.handle_user_email_change(),
  public.handle_new_store(),
  public.ledger_forbid_mutation(),
  public.set_updated_at(),
  public.request_payout(uuid, bigint, text, public.payout_method, jsonb),
  public.admin_approve_payout(uuid),
  public.admin_mark_payout_paid(uuid, text),
  public.admin_reject_payout(uuid, text),
  public.is_admin(),
  public.is_store_member(uuid, public.member_role[])
from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_store_member(uuid, public.member_role[]) to anon, authenticated;
grant execute on function public.request_payout(uuid, bigint, text, public.payout_method, jsonb) to authenticated;
grant execute on function public.admin_approve_payout(uuid) to authenticated;
grant execute on function public.admin_mark_payout_paid(uuid, text) to authenticated;
grant execute on function public.admin_reject_payout(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 14. Row Level Security
-- ---------------------------------------------------------------------
alter table public.currencies          enable row level security;
alter table public.fee_rules           enable row level security;
alter table public.profiles            enable row level security;
alter table public.stores              enable row level security;
alter table public.store_members       enable row level security;
alter table public.products            enable row level security;
alter table public.product_files       enable row level security;
alter table public.course_modules      enable row level security;
alter table public.course_lessons      enable row level security;
alter table public.promo_codes         enable row level security;
alter table public.customers           enable row level security;
alter table public.orders              enable row level security;
alter table public.order_items         enable row level security;
alter table public.payments            enable row level security;
alter table public.webhook_events      enable row level security;
alter table public.entitlements        enable row level security;
alter table public.download_events     enable row level security;
alter table public.ledger_accounts     enable row level security;
alter table public.ledger_transactions enable row level security;
alter table public.ledger_entries      enable row level security;
alter table public.payouts             enable row level security;

-- Référentiels
create policy "currencies: lecture publique" on public.currencies
  for select to anon, authenticated using (true);

create policy "fee_rules: lecture admin" on public.fee_rules
  for select to authenticated using ((select public.is_admin()));

-- Profils
create policy "profiles: lire le sien" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: modifier le sien" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Boutiques
create policy "stores: lecture publique des boutiques actives" on public.stores
  for select to anon, authenticated
  using (status = 'active' or (select public.is_store_member(id)) or (select public.is_admin()));
create policy "stores: créer sa boutique" on public.stores
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "stores: modifier (owner/admin de la boutique)" on public.stores
  for update to authenticated
  using ((select public.is_store_member(id, array['owner', 'admin']::public.member_role[])))
  with check ((select public.is_store_member(id, array['owner', 'admin']::public.member_role[])));

create policy "store_members: voir les membres de ses boutiques" on public.store_members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_store_member(store_id)) or (select public.is_admin()));

-- Produits
create policy "products: lecture publique des produits publiés" on public.products
  for select to anon, authenticated
  using (
    (status = 'published' and exists (select 1 from public.stores s where s.id = store_id and s.status = 'active'))
    or (select public.is_store_member(store_id))
    or (select public.is_admin())
  );
create policy "products: créer" on public.products
  for insert to authenticated with check ((select public.is_store_member(store_id)));
create policy "products: modifier" on public.products
  for update to authenticated
  using ((select public.is_store_member(store_id))) with check ((select public.is_store_member(store_id)));
create policy "products: supprimer" on public.products
  for delete to authenticated using ((select public.is_store_member(store_id, array['owner', 'admin']::public.member_role[])));

-- Contenus produits (fichiers, modules, leçons) : membres de la boutique uniquement.
-- Les acheteurs y accèdent via le serveur (liens signés), jamais directement.
create policy "product_files: membres" on public.product_files
  for all to authenticated
  using ((select public.is_store_member(store_id)))
  with check (
    (select public.is_store_member(store_id))
    and exists (select 1 from public.products p where p.id = product_id and p.store_id = product_files.store_id)
  );
create policy "course_modules: membres" on public.course_modules
  for all to authenticated
  using ((select public.is_store_member(store_id)))
  with check (
    (select public.is_store_member(store_id))
    and exists (select 1 from public.products p where p.id = product_id and p.store_id = course_modules.store_id)
  );
create policy "course_lessons: membres" on public.course_lessons
  for all to authenticated
  using ((select public.is_store_member(store_id)))
  with check (
    (select public.is_store_member(store_id))
    and exists (
      select 1 from public.course_modules m
      where m.id = module_id and m.product_id = course_lessons.product_id and m.store_id = course_lessons.store_id
    )
  );

create policy "promo_codes: membres" on public.promo_codes
  for all to authenticated
  using ((select public.is_store_member(store_id)))
  with check ((select public.is_store_member(store_id)));

-- Ventes : lecture par les membres et l'admin ; écriture serveur uniquement
create policy "customers: lecture membres" on public.customers
  for select to authenticated using ((select public.is_store_member(store_id)) or (select public.is_admin()));
create policy "orders: lecture membres" on public.orders
  for select to authenticated using ((select public.is_store_member(store_id)) or (select public.is_admin()));
create policy "order_items: lecture membres" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id
            and ((select public.is_store_member(o.store_id)) or (select public.is_admin())))
  );
create policy "payments: lecture membres" on public.payments
  for select to authenticated using ((select public.is_store_member(store_id)) or (select public.is_admin()));

-- Accès acheteur : ses propres achats (e-mail vérifié par OTP)
create policy "entitlements: acheteur ou membres" on public.entitlements
  for select to authenticated using (
    lower(email) = lower((select auth.jwt()) ->> 'email')
    or (select public.is_store_member(store_id))
    or (select public.is_admin())
  );

-- Ledger : lecture des comptes de ses boutiques
create policy "ledger_accounts: lecture" on public.ledger_accounts
  for select to authenticated using (
    (store_id is not null and (select public.is_store_member(store_id, array['owner', 'admin']::public.member_role[])))
    or (select public.is_admin())
  );
create policy "ledger_entries: lecture" on public.ledger_entries
  for select to authenticated using (
    exists (select 1 from public.ledger_accounts a where a.id = account_id and a.store_id is not null
            and (select public.is_store_member(a.store_id, array['owner', 'admin']::public.member_role[])))
    or (select public.is_admin())
  );
create policy "ledger_transactions: lecture" on public.ledger_transactions
  for select to authenticated using (
    exists (select 1 from public.ledger_entries e join public.ledger_accounts a on a.id = e.account_id
            where e.transaction_id = ledger_transactions.id and a.store_id is not null
              and (select public.is_store_member(a.store_id, array['owner', 'admin']::public.member_role[])))
    or (select public.is_admin())
  );

create policy "payouts: lecture" on public.payouts
  for select to authenticated using (
    (select public.is_store_member(store_id, array['owner', 'admin']::public.member_role[]))
    or (select public.is_admin())
  );

-- webhook_events, download_events : RLS active, aucune policy → serveur uniquement.

-- ---------------------------------------------------------------------
-- 15. Stockage
--   public-assets : logos, couvertures (public). Chemin : <store_id>/...
--   product-files : fichiers vendus (privé). Chemin : <store_id>/<product_id>/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-assets', 'public-assets', true, 5242880,
   array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']),
  ('product-files', 'product-files', false, null, null)
on conflict (id) do nothing;

create policy "public-assets: lecture publique" on storage.objects
  for select to anon, authenticated using (bucket_id = 'public-assets');
create policy "public-assets: écriture membres" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'public-assets'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );
create policy "public-assets: modification membres" on storage.objects
  for update to authenticated using (
    bucket_id = 'public-assets'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );
create policy "public-assets: suppression membres" on storage.objects
  for delete to authenticated using (
    bucket_id = 'public-assets'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );

-- product-files : les membres déposent et gèrent ; les acheteurs téléchargent
-- uniquement via des URL signées générées côté serveur.
create policy "product-files: lecture membres" on storage.objects
  for select to authenticated using (
    bucket_id = 'product-files'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );
create policy "product-files: dépôt membres" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-files'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );
create policy "product-files: suppression membres" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-files'
    and exists (select 1 from public.store_members m
                where m.user_id = (select auth.uid())
                  and m.store_id::text = (storage.foldername(name))[1])
  );

commit;

-- =====================================================================
-- Après exécution : te donner le rôle administrateur
-- (inscris-toi d'abord sur l'app, puis exécute avec ton e-mail) :
--
--   update public.profiles set role = 'admin' where email = 'ton@email.com';
-- =====================================================================
