-- Fond de la page d'un produit (et de son paiement). Vide = fond de la boutique.
alter table public.products add column if not exists page_bg_color text
  check (page_bg_color is null or page_bg_color ~ '^#[0-9a-fA-F]{6}$');
