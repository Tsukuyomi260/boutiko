-- Dernière consultation de la page Commandes : la pastille ne compte que les ventes arrivées depuis.
alter table public.stores add column if not exists orders_seen_at timestamptz;
grant update (orders_seen_at) on public.stores to authenticated;
