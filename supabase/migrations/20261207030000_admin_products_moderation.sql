-- Modération des produits (réservé aux administrateurs).

create or replace function public.admin_products(
  p_search text default null, p_status text default null, p_store uuid default null, p_limit integer default 100)
returns table (
  id uuid, name text, slug text, type text, status text, cover_url text, summary text,
  price_amount bigint, compare_at_amount bigint, currency text, created_at timestamptz, published_at timestamptz,
  store_id uuid, store_name text, store_slug text, store_status text, owner_email text, sales bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  return query
    select p.id, p.name, p.slug, p.type::text, p.status::text, p.cover_url, p.summary,
      p.price_amount, p.compare_at_amount, p.currency, p.created_at, p.published_at,
      s.id, s.name, s.slug, s.status::text, pr.email,
      (select count(*) from public.order_items oi join public.orders o on o.id = oi.order_id
        where oi.product_id = p.id and o.status = 'paid')
    from public.products p
    join public.stores s on s.id = p.store_id
    left join public.profiles pr on pr.id = s.owner_id
    where (p_status is null or p.status::text = p_status)
      and (p_store is null or p.store_id = p_store)
      and (p_search is null or p_search = '' or p.name ilike '%' || p_search || '%'
           or s.name ilike '%' || p_search || '%' or s.slug ilike '%' || p_search || '%')
    order by coalesce(p.published_at, p.created_at) desc
    limit least(greatest(p_limit, 1), 500);
end; $$;

create or replace function public.admin_product(p_product uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'slug', p.slug, 'type', p.type, 'status', p.status,
    'cover_url', p.cover_url, 'summary', p.summary, 'description', p.description,
    'instructions', p.delivery_instructions, 'external_url', p.external_url,
    'price_amount', p.price_amount, 'compare_at_amount', p.compare_at_amount, 'currency', p.currency,
    'store_name', s.name, 'store_slug', s.slug, 'owner_email', pr.email,
    'files', coalesce((select jsonb_agg(jsonb_build_object('name', f.file_name, 'size', f.size_bytes, 'mime', f.mime_type) order by f.position)
                       from public.product_files f where f.product_id = p.id), '[]'::jsonb),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('title', l.title, 'video_url', l.video_url) order by l.position)
                         from public.course_lessons l where l.product_id = p.id), '[]'::jsonb)
  ) into r
  from public.products p join public.stores s on s.id = p.store_id left join public.profiles pr on pr.id = s.owner_id
  where p.id = p_product;
  return r;
end; $$;

create or replace function public.admin_set_product_status(p_product uuid, p_status public.product_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Action réservée aux administrateurs.' using errcode = '42501'; end if;
  if p_status not in ('published', 'draft') then raise exception 'Statut non autorisé.'; end if;
  update public.products
     set status = p_status,
         published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end
   where id = p_product;
  if not found then raise exception 'Produit introuvable.'; end if;
end; $$;

revoke all on function public.admin_products(text, text, uuid, integer), public.admin_product(uuid),
  public.admin_set_product_status(uuid, public.product_status) from public, anon;
grant execute on function public.admin_products(text, text, uuid, integer), public.admin_product(uuid),
  public.admin_set_product_status(uuid, public.product_status) to authenticated;
