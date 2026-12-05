-- La fonction d'événement rls_auto_enable() (active la RLS sur chaque nouvelle table)
-- n'a pas à être appelable via l'API REST.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
