-- Animation du bouton d'achat, choisie par le vendeur.
alter table public.stores add column if not exists buy_button_style text not null default 'fleche'
  check (buy_button_style in ('fleche', 'rotation', 'pulsation', 'brillance', 'rebond', 'aucune'));
grant update (buy_button_style) on public.stores to authenticated;

-- Frais de l'agrégateur, prélevés sur la commission Boutiko (jamais affichés au vendeur).
alter table public.payments add column if not exists provider_fee bigint check (provider_fee >= 0);

-- Chiffre d'affaires de la boutique (RLS du vendeur : security invoker).
create or replace function public.store_sales_summary(p_store uuid)
returns table (revenue_total bigint, sales_total bigint, revenue_today bigint, sales_today bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(o.total_amount), 0)::bigint,
    count(*)::bigint,
    coalesce(sum(o.total_amount) filter (where o.paid_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'), 0)::bigint,
    (count(*) filter (where o.paid_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'))::bigint
  from public.orders o
  where o.store_id = p_store and o.status = 'paid';
$$;

-- Clients de la boutique avec leurs achats (RLS du vendeur).
create or replace function public.store_customers(
  p_store uuid, p_search text default null, p_only_buyers boolean default true,
  p_sort text default 'recent', p_limit integer default 30, p_offset integer default 0)
returns table (
  id uuid, full_name text, email text, phone text, country text, created_at timestamptz,
  paid_orders bigint, total_spent bigint, last_paid_at timestamptz, attempts bigint, total_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with stats as (
    select c.id, c.full_name, c.email, c.phone, c.country, c.created_at,
      count(o.id) filter (where o.status = 'paid') as paid_orders,
      coalesce(sum(o.total_amount) filter (where o.status = 'paid'), 0)::bigint as total_spent,
      max(o.paid_at) filter (where o.status = 'paid') as last_paid_at,
      count(o.id) as attempts,
      greatest(max(o.paid_at) filter (where o.status = 'paid'), max(o.created_at), c.created_at) as last_activity
    from public.customers c
    left join public.orders o on o.customer_id = c.id
    where c.store_id = p_store
      and (p_search is null or p_search = ''
           or c.full_name ilike '%' || p_search || '%'
           or c.email ilike '%' || p_search || '%'
           or c.phone ilike '%' || p_search || '%')
    group by c.id
  )
  select s.id, s.full_name, s.email, s.phone, s.country, s.created_at,
    s.paid_orders, s.total_spent, s.last_paid_at, s.attempts, count(*) over () as total_count
  from stats s
  where not p_only_buyers or s.paid_orders > 0
  order by
    case when p_sort = 'depense' then s.total_spent end desc nulls last,
    case when p_sort = 'achats' then s.paid_orders end desc nulls last,
    s.last_activity desc
  limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
$$;

revoke all on function public.store_sales_summary(uuid) from public, anon;
revoke all on function public.store_customers(uuid, text, boolean, text, integer, integer) from public, anon;
grant execute on function public.store_sales_summary(uuid) to authenticated, service_role;
grant execute on function public.store_customers(uuid, text, boolean, text, integer, integer) to authenticated, service_role;
