-- Avis des acheteurs : une note de 1 à 5 et, s'ils veulent, un commentaire.
--   - Ouvert 24 h après le paiement, pour toutes les commandes payées, même anciennes. Pas pour une commande à 0 F.
--   - Un avis par acheteur et par produit ; l'acheteur peut le modifier.
--   - Écrit par le serveur seulement, qui vérifie le lien d'achat. Le vendeur répond et peut masquer
--     un commentaire déplacé, mais la note compte toujours : la moyenne ne se trie pas.
begin;

create table public.product_reviews (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores (id) on delete cascade,
  product_id      uuid not null references public.products (id) on delete cascade,
  customer_id     uuid not null references public.customers (id) on delete cascade,
  order_id        uuid not null references public.orders (id) on delete cascade,
  rating          smallint not null check (rating between 1 and 5),
  comment         text check (char_length(comment) <= 1000),
  author_name     text not null check (char_length(author_name) between 1 and 60),  -- nom affiché : « Awa K. »
  comment_hidden  boolean not null default false,
  reply           text check (char_length(reply) <= 1000),
  replied_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (product_id, customer_id)
);
create index product_reviews_store_idx on public.product_reviews (store_id, created_at desc);
create index product_reviews_customer_idx on public.product_reviews (customer_id);
create index product_reviews_order_idx on public.product_reviews (order_id);
create trigger product_reviews_updated_at before update on public.product_reviews
  for each row execute function public.set_updated_at();

-- Le public ne lit jamais la table : il passe par public_reviews, qui tait les commentaires masqués.
alter table public.product_reviews enable row level security;
create policy "product_reviews: lecture membres" on public.product_reviews
  for select to authenticated using ((select public.is_store_member(store_id)) or (select public.is_admin()));
create policy "product_reviews: répondre ou masquer" on public.product_reviews
  for update to authenticated
  using ((select public.is_store_member(store_id))) with check ((select public.is_store_member(store_id)));

revoke all on public.product_reviews from anon, authenticated;
grant select on public.product_reviews to authenticated;
grant update (reply, replied_at, comment_hidden) on public.product_reviews to authenticated;
grant select, insert, update, delete on public.product_reviews to service_role;

-- Demande d'avis déjà envoyée à l'acheteur : une seule par commande.
alter table public.orders add column if not exists review_asked_at timestamptz;
-- Le vendeur lit les commandes colonne par colonne (jamais access_token) : review_requests a besoin de celle-ci.
grant select (review_asked_at) on public.orders to authenticated;
create index if not exists orders_review_ask_idx on public.orders (paid_at)
  where status = 'paid' and review_asked_at is null;

-- Avis d'une boutique, ou d'un seul produit, tels que tout le monde les voit.
create or replace function public.public_reviews(p_store uuid, p_product uuid default null, p_limit integer default 12)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select v.id, v.product_id, v.rating, v.author_name, v.comment, v.comment_hidden, v.reply, v.created_at,
      p.name as product_name,
      case when p.status = 'published' then p.slug end as product_slug
    from public.product_reviews v
    join public.products p on p.id = v.product_id
    where v.store_id = p_store
      and (p_product is null or v.product_id = p_product)
      and (exists (select 1 from public.stores s where s.id = p_store and s.status = 'active')
           or (select public.is_store_member(p_store)))
  )
  select jsonb_build_object(
    -- Nombre d'avis à 1, 2, 3, 4 et 5 étoiles.
    'stars', (
      select jsonb_build_array(
        count(*) filter (where r.rating = 1),
        count(*) filter (where r.rating = 2),
        count(*) filter (where r.rating = 3),
        count(*) filter (where r.rating = 4),
        count(*) filter (where r.rating = 5))
      from r),
    'products', (
      select coalesce(jsonb_object_agg(t.product_id::text, jsonb_build_object('count', t.n, 'sum', t.total)), '{}'::jsonb)
      from (select r.product_id, count(*) as n, sum(r.rating) as total from r group by r.product_id) t),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', l.id,
        'rating', l.rating,
        'author', l.author_name,
        'at', l.created_at,
        'comment', case when not l.comment_hidden then l.comment end,
        'reply', case when not l.comment_hidden then l.reply end,
        'product', l.product_name,
        'slug', l.product_slug
      ) order by l.created_at desc), '[]'::jsonb)
      from (
        select * from r where r.comment is not null
        order by r.created_at desc limit least(greatest(p_limit, 1), 50)
      ) l)
  );
$$;
revoke all on function public.public_reviews(uuid, uuid, integer) from public;
grant execute on function public.public_reviews(uuid, uuid, integer) to anon, authenticated, service_role;

-- Achats dont on peut demander l'avis : payés depuis plus de 24 h, sans avis, jamais sollicités.
-- Le vendeur ne voit que ceux de sa boutique (RLS) ; le serveur les voit tous.
create or replace function public.review_requests(p_store uuid default null, p_since timestamptz default null, p_limit integer default 500)
returns table (order_id uuid, store_id uuid, customer_id uuid, product_id uuid, product_name text, paid_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.id, o.store_id, o.customer_id, i.product_id, p.name, o.paid_at
  from public.orders o
  join public.order_items i on i.order_id = o.id
  join public.products p on p.id = i.product_id and p.status = 'published'
  join public.stores s on s.id = o.store_id and s.status = 'active'
  where o.status = 'paid'
    and o.total_amount > 0
    and o.review_asked_at is null
    and o.paid_at <= now() - interval '24 hours'
    and (p_since is null or o.paid_at >= p_since)
    and (p_store is null or o.store_id = p_store)
    and not exists (
      select 1 from public.product_reviews v
      where v.product_id = i.product_id and v.customer_id = o.customer_id)
  order by o.paid_at desc
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.review_requests(uuid, timestamptz, integer) from public, anon;
grant execute on function public.review_requests(uuid, timestamptz, integer) to authenticated, service_role;

commit;
