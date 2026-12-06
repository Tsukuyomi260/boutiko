-- Boutique publique, étape « partager » de l'accueil et suivi Meta (Pixel + API de conversion).

-- Étape « partager le lien » de l'accueil vendeur.
alter table public.stores add column if not exists link_shared_at timestamptz;

-- Pixel Meta : l'identifiant est public (il apparaît dans la page de toute façon).
alter table public.stores add column if not exists meta_pixel_id text
  check (meta_pixel_id is null or meta_pixel_id ~ '^[0-9]{5,20}$');

-- Secrets d'intégration : jamais lisibles publiquement (la table stores l'est).
create table if not exists public.store_secrets (
  store_id uuid primary key references public.stores(id) on delete cascade,
  meta_capi_token text check (meta_capi_token is null or length(meta_capi_token) between 20 and 500),
  meta_test_event_code text check (meta_test_event_code is null or meta_test_event_code ~ '^[A-Za-z0-9]{3,30}$'),
  updated_at timestamptz not null default now()
);
alter table public.store_secrets enable row level security;

create policy "store_secrets: lecture owner/admin" on public.store_secrets
  for select to authenticated
  using ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));
create policy "store_secrets: créer owner/admin" on public.store_secrets
  for insert to authenticated
  with check ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));
create policy "store_secrets: modifier owner/admin" on public.store_secrets
  for update to authenticated
  using ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])))
  with check ((select public.is_store_member(store_id, array['owner'::member_role, 'admin'::member_role])));

revoke all on public.store_secrets from anon;

-- Sommaire public d'un produit en ligne : noms des fichiers et plan du cours,
-- sans chemins de stockage ni contenu des leçons.
create or replace function public.public_product_outline(p_product uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.id is null then null else jsonb_build_object(
    'files', coalesce((
      select jsonb_agg(jsonb_build_object('name', f.file_name, 'size', f.size_bytes, 'mime', f.mime_type) order by f.position, f.created_at)
      from public.product_files f where f.product_id = p.id), '[]'::jsonb),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', m.title,
        'lessons', coalesce((
          select jsonb_agg(jsonb_build_object('title', l.title, 'duration', l.duration_seconds, 'preview', l.is_preview) order by l.position, l.created_at)
          from public.course_lessons l where l.module_id = m.id), '[]'::jsonb)
      ) order by m.position, m.created_at)
      from public.course_modules m where m.product_id = p.id), '[]'::jsonb)
  ) end
  from (select pr.id from public.products pr
        join public.stores s on s.id = pr.store_id
        where pr.id = p_product and pr.status = 'published' and s.status = 'active') p
  right join (select 1) one on true;
$$;

revoke all on function public.public_product_outline(uuid) from public;
grant execute on function public.public_product_outline(uuid) to anon, authenticated;

-- Les colonnes de stores modifiables par le vendeur sont listées une à une (voir init).
grant update (meta_pixel_id, link_shared_at) on public.stores to authenticated;
revoke delete, truncate, references, trigger on public.store_secrets from authenticated;
