-- Couleur de fond de la boutique publique (claire, choisie par le vendeur).
alter table public.stores add column if not exists bg_color text not null default '#FFFFFF'
  check (bg_color ~ '^#[0-9a-fA-F]{6}$');
grant update (bg_color) on public.stores to authenticated;
