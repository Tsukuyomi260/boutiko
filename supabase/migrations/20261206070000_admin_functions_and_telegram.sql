-- EN ATTENTE DE VALIDATION : pas encore appliquée sur la base.
--
-- 1. Fonctions d'administration (réservées aux comptes profiles.role = 'admin') :
--    admin_overview, admin_payouts, admin_stores, admin_set_store_status.
-- 2. Table store_notification_settings : liaison d'une boutique à un chat Telegram
--    + choix des événements notifiés. Le chat ne peut être écrit que par le bot (serveur).
--
-- Ne donne AUCUN rôle admin : à faire à la main (voir la fin du fichier).

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_today timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'gmv', (select coalesce(sum(total_amount), 0) from public.orders where status = 'paid'),
    'gmv_today', (select coalesce(sum(total_amount), 0) from public.orders where status = 'paid' and paid_at >= v_today),
    'gmv_30', (select coalesce(sum(total_amount), 0) from public.orders where status = 'paid' and paid_at >= now() - interval '30 days'),
    'sales', (select count(*) from public.orders where status = 'paid'),
    'sales_today', (select count(*) from public.orders where status = 'paid' and paid_at >= v_today),
    'commission', (select coalesce(sum(fee_amount), 0) from public.orders where status = 'paid'),
    'commission_30', (select coalesce(sum(fee_amount), 0) from public.orders where status = 'paid' and paid_at >= now() - interval '30 days'),
    'provider_fees', (select coalesce(sum(p.provider_fee), 0) from public.payments p join public.orders o on o.id = p.order_id where o.status = 'paid'),
    'stores', (select count(*) from public.stores),
    'stores_active', (select count(distinct store_id) from public.orders where status = 'paid' and paid_at >= now() - interval '30 days'),
    'sellers_balance', (select coalesce(sum(available_amount + pending_amount + reserved_amount), 0) from public.store_balances),
    'payouts_pending', (select count(*) from public.payouts where status in ('requested', 'approved', 'processing')),
    'payouts_pending_amount', (select coalesce(sum(amount), 0) from public.payouts where status in ('requested', 'approved', 'processing'))
  );
end; $$;

create or replace function public.admin_payouts(p_statuses text[] default null, p_limit integer default 100)
returns table (id uuid, store_id uuid, store_name text, store_slug text, owner_email text, amount bigint, currency text,
  status text, destination jsonb, rejection_reason text, provider_reference text, created_at timestamptz, paid_at timestamptz, available bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  return query
    select p.id, p.store_id, s.name, s.slug, pr.email, p.amount, p.currency, p.status::text, p.destination,
      p.rejection_reason, p.provider_reference, p.created_at, p.paid_at,
      coalesce((select b.available_amount from public.store_balances b where b.store_id = p.store_id and b.currency = p.currency), 0)::bigint
    from public.payouts p join public.stores s on s.id = p.store_id left join public.profiles pr on pr.id = s.owner_id
    where p_statuses is null or p.status::text = any (p_statuses)
    order by case when p.status in ('requested', 'approved', 'processing') then 0 else 1 end, p.created_at desc
    limit least(greatest(p_limit, 1), 500);
end; $$;

create or replace function public.admin_stores(p_search text default null, p_limit integer default 100)
returns table (id uuid, name text, slug text, status text, owner_email text, created_at timestamptz,
  products bigint, sales bigint, revenue bigint, commission bigint, balance bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  return query
    select s.id, s.name, s.slug, s.status::text, pr.email, s.created_at,
      (select count(*) from public.products x where x.store_id = s.id and x.status = 'published'),
      (select count(*) from public.orders o where o.store_id = s.id and o.status = 'paid'),
      (select coalesce(sum(o.total_amount), 0) from public.orders o where o.store_id = s.id and o.status = 'paid')::bigint,
      (select coalesce(sum(o.fee_amount), 0) from public.orders o where o.store_id = s.id and o.status = 'paid')::bigint,
      (select coalesce(sum(b.available_amount + b.pending_amount + b.reserved_amount), 0) from public.store_balances b where b.store_id = s.id)::bigint
    from public.stores s left join public.profiles pr on pr.id = s.owner_id
    where p_search is null or p_search = '' or s.name ilike '%' || p_search || '%' or s.slug ilike '%' || p_search || '%' or pr.email ilike '%' || p_search || '%'
    order by s.created_at desc
    limit least(greatest(p_limit, 1), 500);
end; $$;

create or replace function public.admin_set_store_status(p_store_id uuid, p_status public.store_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  update public.stores set status = p_status where id = p_store_id;
  if not found then raise exception 'Boutique introuvable.'; end if;
end; $$;

revoke all on function public.admin_overview(), public.admin_payouts(text[], integer), public.admin_stores(text, integer),
  public.admin_set_store_status(uuid, public.store_status) from public, anon;
grant execute on function public.admin_overview(), public.admin_payouts(text[], integer), public.admin_stores(text, integer),
  public.admin_set_store_status(uuid, public.store_status) to authenticated;

-- ─── Notifications Telegram ────────────────────────────────────────────────
create table if not exists public.store_notification_settings (
  store_id uuid primary key references public.stores(id) on delete cascade,
  telegram_chat_id bigint,
  telegram_username text,
  telegram_linked_at timestamptz,
  link_token text unique,
  link_token_expires_at timestamptz,
  notify_sales boolean not null default true,
  notify_failures boolean not null default true,
  notify_payouts boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.store_notification_settings enable row level security;
create policy "notif: lecture owner/admin" on public.store_notification_settings for select to authenticated
  using ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));
create policy "notif: créer owner/admin" on public.store_notification_settings for insert to authenticated
  with check ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));
create policy "notif: modifier owner/admin" on public.store_notification_settings for update to authenticated
  using ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])))
  with check ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));
revoke all on public.store_notification_settings from anon, authenticated;
grant select on public.store_notification_settings to authenticated;
grant insert (store_id, link_token, link_token_expires_at, notify_sales, notify_failures, notify_payouts, updated_at)
  on public.store_notification_settings to authenticated;
grant update (link_token, link_token_expires_at, notify_sales, notify_failures, notify_payouts, telegram_chat_id, telegram_username, telegram_linked_at, updated_at)
  on public.store_notification_settings to authenticated;
grant select, insert, update, delete on public.store_notification_settings to service_role;

-- Un vendeur peut déconnecter (chat vide) mais jamais choisir un identifiant de chat.
create or replace function public.notif_guard_chat() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.telegram_chat_id is not null
     and new.telegram_chat_id is distinct from old.telegram_chat_id then
    raise exception 'Le compte Telegram se connecte depuis le bot.' using errcode = '42501';
  end if;
  return new;
end; $$;
drop trigger if exists notif_guard_chat on public.store_notification_settings;
create trigger notif_guard_chat before update on public.store_notification_settings
  for each row execute function public.notif_guard_chat();

-- ─── Rôle administrateur : À LANCER TOI-MÊME dans Supabase → SQL Editor ────
-- update public.profiles set role = 'admin' where email = '<ton e-mail de connexion>';
