-- Le vendeur peut annuler sa demande tant qu'elle n'est pas traitée : le montant redevient disponible.
create or replace function public.cancel_payout(p_payout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payouts%rowtype;
begin
  select * into p from public.payouts where id = p_payout_id for update;
  if not found then
    raise exception 'Retrait introuvable.';
  end if;
  if not public.is_store_member(p.store_id, array['owner']::public.member_role[]) then
    raise exception 'Seul le propriétaire de la boutique peut annuler un retrait.' using errcode = '42501';
  end if;
  if p.status <> 'requested' then
    raise exception 'Ce retrait est déjà en cours de traitement : il ne peut plus être annulé.';
  end if;

  perform public.ledger_post(
    'payout_rejected', 'payout', p.id, 'payout_cancel:' || p.id,
    jsonb_build_array(
      jsonb_build_object('account', public.ledger_account('seller_payout_reserved', p.store_id, p.currency), 'amount', p.amount),
      jsonb_build_object('account', public.ledger_account('seller_available', p.store_id, p.currency), 'amount', -p.amount)
    )
  );
  update public.payouts set status = 'canceled' where id = p.id;
end;
$$;
revoke all on function public.cancel_payout(uuid) from public, anon;
grant execute on function public.cancel_payout(uuid) to authenticated;

-- Mouvements du solde disponible (RLS du vendeur : security invoker).
-- amount > 0 : argent qui arrive ; < 0 : argent qui part.
create or replace function public.store_wallet_movements(p_store uuid, p_currency text, p_limit integer default 50)
returns table (id bigint, kind text, amount bigint, created_at timestamptz, order_number bigint, payout_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, t.kind::text, (-e.amount)::bigint, e.created_at,
    case when t.reference_type = 'order' then (select o.number from public.orders o where o.id = t.reference_id) end,
    case when t.reference_type = 'payout' then t.reference_id end
  from public.ledger_entries e
  join public.ledger_accounts a on a.id = e.account_id
  join public.ledger_transactions t on t.id = e.transaction_id
  where a.store_id = p_store and a.currency = p_currency and a.kind = 'seller_available'
  order by e.created_at desc, e.id desc
  limit least(greatest(p_limit, 1), 200);
$$;
revoke all on function public.store_wallet_movements(uuid, text, integer) from public, anon;
grant execute on function public.store_wallet_movements(uuid, text, integer) to authenticated, service_role;
