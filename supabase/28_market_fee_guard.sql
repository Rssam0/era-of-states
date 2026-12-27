-- 28_market_fee_guard.sql
-- A 2% market fee on a 1-credit trade rounds to zero, and the ledger rejects a zero-amount
-- entry, so a seller's first cheap sale crashed the server. Waive a zero fee instead.
\set ON_ERROR_STOP on
begin;
CREATE OR REPLACE FUNCTION public.market_match(p_order uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o public.market_orders;
  other public.market_orders;
  v_qty numeric;
  v_price bigint;
  v_gross bigint;
  v_fee bigint;
  v_entries jsonb;
  v_refund bigint;
  v_country uuid;
begin
  select * into o from public.market_orders where id = p_order for update;
  if not found or o.status <> 'open' then return; end if;

  v_country := coalesce(o.country_id, (select id from public.countries where code = 'SD'));

  loop
    select * into other
      from public.market_orders mo
     where mo.resource_code = o.resource_code
       and mo.side <> o.side
       and mo.status = 'open'
       and mo.player_id <> o.player_id
       and ((o.side = 'buy' and mo.price <= o.price) or (o.side = 'sell' and mo.price >= o.price))
     order by case when o.side = 'buy' then mo.price end asc,
              case when o.side = 'sell' then mo.price end desc,
              mo.created_at asc
     limit 1
     for update;

    exit when not found;

    v_qty := least(o.remaining, other.remaining);
    v_price := other.price;
    v_gross := round(v_price * v_qty)::bigint;
    v_fee := round(v_gross * public.tax_rate(v_country, 'market'))::bigint;
    if v_fee > v_gross then v_fee := v_gross; end if;

    declare
      buyer public.market_orders;
      seller public.market_orders;
    begin
      if o.side = 'buy' then buyer := o; seller := other; else buyer := other; seller := o; end if;

      -- money: buyer escrow -> seller (net) + treasury (fee)
      -- a fee that rounds to zero is waived: the ledger never takes a zero-amount entry
      v_entries := jsonb_build_array(
        jsonb_build_object('wallet', public.wallet_of('escrow', buyer.id), 'amount', -v_gross)
      );
      if v_gross - v_fee > 0 then
        v_entries := v_entries || jsonb_build_array(
          jsonb_build_object('wallet', public.wallet_of('player', seller.player_id), 'amount', v_gross - v_fee));
      end if;
      if v_fee > 0 then
        v_entries := v_entries || jsonb_build_array(
          jsonb_build_object('wallet', public.wallet_of('country', v_country), 'amount', v_fee));
      end if;
      perform public.post_transaction('market_fill', o.id, 'fill:' || buyer.id::text || ':' || seller.id::text || ':' || v_qty::text,
        v_entries, jsonb_build_object('resource', o.resource_code, 'quantity', v_qty, 'price', v_price));

      -- a buyer whose limit is above the fill price gets the difference back
      v_refund := round((buyer.price - v_price) * v_qty)::bigint;
      if buyer.price > v_price and v_refund > 0 then
        perform public.move_money('escrow', buyer.id, 'player', buyer.player_id, v_refund,
          'market_refund', buyer.id, 'refund:' || buyer.id::text || ':' || seller.id::text || ':' || v_qty::text);
        update public.market_order_escrow set reserved_amount = reserved_amount - v_refund where order_id = buyer.id;
      end if;
      update public.market_order_escrow set reserved_amount = reserved_amount - (v_gross - coalesce(v_refund,0))
       where order_id = buyer.id;

      -- inventory: seller escrow -> buyer
      update public.market_inventory_escrow set reserved_quantity = reserved_quantity - v_qty
       where order_id = seller.id;
      update public.player_inventory
         set quantity = greatest(0, quantity - v_qty),
             locked_quantity = greatest(0, locked_quantity - v_qty)
       where player_id = seller.player_id and resource_code = o.resource_code;
      insert into public.player_inventory(player_id, resource_code, quantity)
      values (buyer.player_id, o.resource_code, v_qty)
      on conflict (player_id, resource_code) do update set quantity = public.player_inventory.quantity + excluded.quantity;

      insert into public.market_fills(resource_code, buy_order_id, sell_order_id, buyer_id, seller_id, quantity, price, gross, fee)
      values (o.resource_code, buyer.id, seller.id, buyer.player_id, seller.player_id, v_qty, v_price, v_gross, v_fee);

      update public.market_orders
         set remaining = remaining - v_qty,
             status = case when remaining - v_qty <= 0 then 'filled' else 'open' end
       where id in (buyer.id, seller.id);

      perform public.record_mission_event(seller.player_id, 'market_sell', ceil(v_qty)::int, null);
      perform public.award_xp(buyer.player_id, public.cfg_i('xp_market_fill'), 'market_fill');
      perform public.award_xp(seller.player_id, public.cfg_i('xp_market_fill'), 'market_fill');
      perform public.emit_event('market_fill', o.id,
        jsonb_build_object('resource', o.resource_code, 'quantity', v_qty, 'price', v_price, 'fee', v_fee));
    end;

    select * into o from public.market_orders where id = p_order for update;
    exit when o.status <> 'open';
  end loop;
end $function$

;
commit;
