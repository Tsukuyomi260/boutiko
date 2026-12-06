-- Les vendeurs (propriétaire/admin, filtrés par la RLS) lisent et enregistrent leurs réglages Meta.
grant select, insert, update on public.store_secrets to authenticated;
