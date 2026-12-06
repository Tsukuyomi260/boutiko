-- Visites de la boutique publique : compteurs agrégés par jour (aucune donnée personnelle).
create table if not exists public.store_page_views (
  store_id   uuid not null references public.stores(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  kind       text not null check (kind in ('store', 'product', 'checkout')),
  day        date not null,
  views      integer not null default 0 check (views >= 0),
  unique nulls not distinct (store_id, kind, day, product_id)
);
create index if not exists store_page_views_store_day_idx on public.store_page_views (store_id, day);
alter table public.store_page_views enable row level security;
create policy "store_page_views: lecture membres" on public.store_page_views
  for select to authenticated using ((select public.is_store_member(store_id)));
revoke all on public.store_page_views from anon, authenticated;
grant select on public.store_page_views to authenticated;
grant select, insert, update, delete on public.store_page_views to service_role;

-- Compte une visite. Appelée par la vitrine (clé publique) : n'accepte que les boutiques
-- actives et les produits en ligne, et n'expose rien en retour.
create or replace function public.track_view(p_store_slug text, p_kind text, p_product_slug text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid;
  v_product uuid;
begin
  if p_kind not in ('store', 'product', 'checkout') then return; end if;
  select id into v_store from public.stores where slug = p_store_slug and status = 'active';
  if v_store is null then return; end if;
  if p_kind <> 'store' then
    select id into v_product from public.products
     where store_id = v_store and slug = p_product_slug and status = 'published';
    if v_product is null then return; end if;
  end if;
  insert into public.store_page_views (store_id, product_id, kind, day, views)
  values (v_store, v_product, p_kind, (now() at time zone 'Africa/Lagos')::date, 1)
  on conflict (store_id, kind, day, product_id) do update set views = public.store_page_views.views + 1;
end;
$$;
revoke all on function public.track_view(text, text, text) from public;
grant execute on function public.track_view(text, text, text) to anon, authenticated;

-- Statistiques d'une période (RLS du vendeur : security invoker).
create or replace function public.store_stats(p_store uuid, p_days integer default 30, p_tz text default 'Africa/Lagos')
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with b as (
    select
      (now() at time zone p_tz)::date - (greatest(least(p_days, 366), 1) - 1) as d_from,
      (now() at time zone p_tz)::date as d_to,
      greatest(least(p_days, 366), 1) as n
  ),
  bounds as (
    select d_from, d_to, n,
      (d_from::timestamp at time zone p_tz) as t_from,
      ((d_from - n)::timestamp at time zone p_tz) as t_prev
    from b
  ),
  paid as (
    select o.id, o.total_amount, o.paid_at, o.country, (o.paid_at at time zone p_tz)::date as day
    from public.orders o, bounds
    where o.store_id = p_store and o.status = 'paid' and o.paid_at >= bounds.t_prev
  ),
  launched as (
    select o.id, o.created_at from public.orders o, bounds
    where o.store_id = p_store and o.created_at >= bounds.t_prev
  ),
  pays as (
    select p.network, p.status, p.failure_code, p.created_at from public.payments p, bounds
    where p.store_id = p_store and p.created_at >= bounds.t_from
  ),
  views as (
    select v.kind, v.product_id, v.day, v.views from public.store_page_views v, bounds
    where v.store_id = p_store and v.day >= bounds.d_from - bounds.n
  )
  select jsonb_build_object(
    'from', (select d_from from bounds),
    'to', (select d_to from bounds),
    'revenue', (select coalesce(sum(total_amount), 0) from paid, bounds where paid_at >= t_from),
    'revenue_prev', (select coalesce(sum(total_amount), 0) from paid, bounds where paid_at < t_from),
    'sales', (select count(*) from paid, bounds where paid_at >= t_from),
    'sales_prev', (select count(*) from paid, bounds where paid_at < t_from),
    'launched', (select count(*) from launched, bounds where created_at >= t_from),
    'launched_prev', (select count(*) from launched, bounds where created_at < t_from),
    'views', jsonb_build_object(
      'store', (select coalesce(sum(views), 0) from views, bounds where kind = 'store' and day >= d_from),
      'product', (select coalesce(sum(views), 0) from views, bounds where kind = 'product' and day >= d_from),
      'checkout', (select coalesce(sum(views), 0) from views, bounds where kind = 'checkout' and day >= d_from),
      'total_prev', (select coalesce(sum(views), 0) from views, bounds where day < d_from)
    ),
    'tracking_since', (select min(day) from public.store_page_views where store_id = p_store),
    'daily', (
      select jsonb_agg(jsonb_build_object(
        'day', d,
        'revenue', (select coalesce(sum(total_amount), 0) from paid where paid.day = d),
        'sales', (select count(*) from paid where paid.day = d),
        'views', (select coalesce(sum(views), 0) from views where views.day = d)
      ) order by d)
      from bounds, generate_series(bounds.d_from, bounds.d_to, interval '1 day') as g(d0), lateral (select g.d0::date as d) x
    ),
    'products', (
      select coalesce(jsonb_agg(t order by t.revenue desc, t.views desc), '[]'::jsonb) from (
        select pr.id, pr.name, pr.cover_url,
          coalesce((select sum(oi.unit_amount * oi.quantity) from public.order_items oi join paid on paid.id = oi.order_id, bounds where oi.product_id = pr.id and paid.paid_at >= bounds.t_from), 0) as revenue,
          coalesce((select count(*) from public.order_items oi join paid on paid.id = oi.order_id, bounds where oi.product_id = pr.id and paid.paid_at >= bounds.t_from), 0) as sales,
          coalesce((select sum(views) from views, bounds where views.product_id = pr.id and views.kind = 'product' and views.day >= bounds.d_from), 0) as views,
          coalesce((select sum(views) from views, bounds where views.product_id = pr.id and views.kind = 'checkout' and views.day >= bounds.d_from), 0) as checkout_views
        from public.products pr
        where pr.store_id = p_store and pr.status <> 'archived'
      ) t
      where t.revenue > 0 or t.views > 0 or t.checkout_views > 0
    ),
    'methods', (
      select coalesce(jsonb_agg(m order by m.attempts desc), '[]'::jsonb) from (
        select network, count(*) as attempts, count(*) filter (where status in ('succeeded', 'refunded')) as succeeded
        from pays where network is not null group by network
      ) m
    ),
    'failures', (
      select coalesce(jsonb_agg(f order by f.count desc), '[]'::jsonb) from (
        select coalesce(failure_code, 'unknown') as code, count(*) as count from pays where status = 'failed' group by 1
      ) f
    ),
    'countries', (
      select coalesce(jsonb_agg(c order by c.revenue desc), '[]'::jsonb) from (
        select country, count(*) as sales, sum(total_amount) as revenue from paid, bounds
        where paid_at >= t_from and country is not null group by country
      ) c
    )
  );
$$;
revoke all on function public.store_stats(uuid, integer, text) from public, anon;
grant execute on function public.store_stats(uuid, integer, text) to authenticated, service_role;
