-- Autres produits de la boutique en bas de chaque page produit : masqués par défaut.
alter table public.stores add column if not exists show_other_products boolean not null default false;
grant update (show_other_products) on public.stores to authenticated;
