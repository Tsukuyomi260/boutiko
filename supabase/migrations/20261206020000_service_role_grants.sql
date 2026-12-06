-- Le serveur (clé secrète, API NestJS) a besoin d'un accès complet : les nouveaux projets
-- Supabase ne l'accordent plus par défaut.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

grant execute on function
  public.record_sale(uuid),
  public.release_order_funds(uuid),
  public.release_due_funds(),
  public.compute_fee(uuid, bigint),
  public.ledger_account(public.ledger_account_kind, uuid, text),
  public.ledger_balance(uuid),
  public.ledger_post(public.ledger_tx_kind, text, uuid, text, jsonb, text),
  public.public_product_outline(uuid)
to service_role;
