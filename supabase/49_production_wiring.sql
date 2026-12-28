-- 49_production_wiring.sql
-- The production skill now moves the production line, and the manager path reads the
-- skill table the game actually uses. Level 0 of production is the base value in
-- skill_defs (30), level 10 is 60, so the factor runs 1.00 to 2.00.

\set ON_ERROR_STOP on
begin;

-- 1. the one skill the v34 seed missed
insert into public.skill_defs (code, name_ar, kind, base_value, per_level, max_level, start_level, unlock_level, unit_ar, description_ar, sort_order)
values ('lootChance', 'فرصة الغنيمة', 'war', 5, 2, 10, 1, 1, '٪', 'احتمال سقوط صندوق مع كل ضربة، وكل نقطة تعطي ١٪ صندوقاً و٠٫٠١٪ صندوقاً نخبوياً.', 14)
on conflict (code) do update set
  name_ar = excluded.name_ar, base_value = excluded.base_value, per_level = excluded.per_level,
  max_level = excluded.max_level, start_level = excluded.start_level, unlock_level = excluded.unlock_level,
  unit_ar = excluded.unit_ar, description_ar = excluded.description_ar, sort_order = excluded.sort_order;

-- 2. the factor itself, read from the skill table so a rebalance needs no code change
create or replace function public.production_skill_factor(p_player uuid)
returns numeric
language sql
stable
security definer
set search_path to 'public'
as $function$
  select round(
    public.player_skill_value(p_player, 'production')::numeric
    / greatest(coalesce((select base_value from public.skill_defs where code = 'production'), 30), 1)
  , 4);
$function$;

-- 3. the hourly tick and the company preview use it
CREATE OR REPLACE FUNCTION public.tick_hourly(p_hour timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_hour timestamptz := date_trunc('hour', p_hour);
  v_tick uuid;
  v_rows int := 0;
  c record;
  e record;
  v_wage_total bigint;
  v_paid boolean;
  v_rate numeric;
  v_tax bigint;
  v_produced numeric;
  v_prod_int int;
  v_input record;
  v_have numeric;
  v_can_produce boolean;
  v_capacity numeric;
  v_stored numeric;
  v_lost numeric;
  v_mgr_bonus numeric;
  v_spec numeric;
  v_region_bonus numeric;
  v_base numeric;
  v_occupied boolean;
  v_core boolean;
  v_manager_salary bigint;
  v_result jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('economy_tick'));

  v_tick := public.tick_claim('hourly', v_hour);
  if v_tick is null then
    return jsonb_build_object('period', v_hour, 'skipped', true);
  end if;

  begin
    -- 1. expire market orders and return escrow
    for c in select * from public.market_orders where status = 'open' and expires_at <= v_hour for update loop
      if c.side = 'buy' then
        declare v_refund bigint;
        begin
          select reserved_amount into v_refund from public.market_order_escrow where order_id = c.id;
          if coalesce(v_refund,0) > 0 then
            perform public.move_money('escrow', c.id, 'player', c.player_id, v_refund,
              'market_expiry', c.id, 'expire:' || c.id::text);
            update public.market_order_escrow set reserved_amount = 0 where order_id = c.id;
          end if;
        end;
      else
        declare v_qty numeric;
        begin
          select reserved_quantity into v_qty from public.market_inventory_escrow where order_id = c.id;
          update public.player_inventory set locked_quantity = greatest(0, locked_quantity - coalesce(v_qty,0))
           where player_id = c.player_id and resource_code = c.resource_code;
          update public.market_inventory_escrow set reserved_quantity = 0 where order_id = c.id;
        end;
      end if;
      update public.market_orders set status = 'expired', remaining = 0 where id = c.id;
      v_rows := v_rows + 1;
    end loop;
    perform public.tick_checkpoint(v_tick, 'market_expiry', v_rows);

    -- 2. expire listings, proposals and contracts
    update public.job_listings set status = 'expired' where status = 'open' and expires_at <= v_hour;
    update public.manager_listings set status = 'expired' where status = 'open' and expires_at <= v_hour;
    update public.diplomatic_proposals set status = 'expired' where status = 'pending' and expires_at <= v_hour;
    update public.employment_contracts set status = 'ended'
     where status = 'active' and (end_at <= v_hour or (notice_at is not null and notice_at <= v_hour));
    perform public.tick_checkpoint(v_tick, 'expiry', 0);

    -- 3. wages, then 4. production
    v_rows := 0;
    for c in select * from public.companies where status = 'active' order by id for update loop
      select coalesce(sum(wage),0) into v_wage_total
        from public.company_employees where company_id = c.id and status = 'active';
      select coalesce(sum(salary),0) into v_manager_salary
        from public.company_managers where company_id = c.id and status = 'active';
      v_wage_total := coalesce(v_wage_total,0) + coalesce(v_manager_salary,0);

      v_paid := true;
      if v_wage_total > 0 then
        if public.wallet_balance('company', c.id) >= v_wage_total then
          v_rate := public.tax_rate(c_owner_country(c.id), 'income');
          v_tax := round(v_wage_total * v_rate)::bigint;
          perform public.post_transaction('wages', c.id, 'wages:' || c.id::text || ':' || v_hour::text,
            jsonb_build_array(
              jsonb_build_object('wallet', public.wallet_of('company', c.id), 'amount', -v_wage_total),
              jsonb_build_object('wallet', public.wallet_of('households','00000000-0000-0000-0000-000000000000'), 'amount', (v_wage_total - v_tax)),
              jsonb_build_object('wallet', public.wallet_of('country', c_owner_country(c.id)), 'amount', v_tax)
            ), jsonb_build_object('period', v_hour));
          update public.company_employees set last_paid_at = v_hour where company_id = c.id and status = 'active';
          update public.companies set wage_arrears = 0 where id = c.id;
        else
          update public.companies set wage_arrears = wage_arrears + 1 where id = c.id;
          v_paid := false;
          perform public.emit_event('wages_missed', c.id, jsonb_build_object('period', v_hour, 'needed', v_wage_total));
        end if;
      end if;
      v_rows := v_rows + 1;

      continue when not v_paid;
      continue when not exists (select 1 from public.company_employees where company_id = c.id and status = 'active');

      -- production: P = (S/4) * (1+M) * (H/100) * (1+X) * (1+R)
      select
        avg(e2.production)::numeric,
        avg(e2.happiness)::numeric
      into v_base, v_produced
      from public.company_employees e2 where e2.company_id = c.id and e2.status = 'active';

      v_mgr_bonus := least(coalesce((select sum(management_level) from public.company_managers where company_id = c.id and status='active'),0)
                           * public.cfg_n('manager_bonus_per_level'), public.cfg_n('manager_bonus_max'));

      select coalesce(max(bonus),0) into v_spec from public.employee_specialization
       where employee_id in (select id from public.company_employees where company_id = c.id and status='active');

      select
        exists (select 1 from public.regions r where r.id = c.region_id and r.current_controller_id <> r.country_core_id),
        exists (select 1 from public.regions r where r.id = c.region_id and r.current_controller_id = r.country_core_id)
      into v_occupied, v_core;

      v_region_bonus := 0;
      if v_core then v_region_bonus := v_region_bonus + public.cfg_n('core_region_bonus'); end if;
      if v_occupied then v_region_bonus := v_region_bonus + public.cfg_n('occupied_penalty'); end if;
      v_region_bonus := v_region_bonus + (select infrastructure * public.cfg_n('infrastructure_bonus_per_level')
                                           from public.regions where id = c.region_id);

      v_produced := (v_base / 4) * (1 + v_mgr_bonus) * (v_produced / 100) * (1 + v_spec) * (1 + v_region_bonus)
                   * public.production_skill_factor(c.owner_id);
      v_produced := v_produced + c.production_remainder;
      v_prod_int := floor(v_produced)::int;
      update public.companies set production_remainder = v_produced - v_prod_int where id = c.id;

      -- inputs
      v_can_produce := true;
      for v_input in
        select ri.resource_code, ri.quantity,
               coalesce((select quantity from public.company_storage
                          where company_id = c.id and resource_code = ri.resource_code), 0) as have
          from public.recipe_inputs ri
          join public.recipes rc on rc.id = ri.recipe_id
         where rc.product_code = c.product_code
      loop
        v_have := v_input.have;
        if v_have < (v_input.quantity / greatest((select output_qty from public.recipes where product_code = c.product_code),1)) * v_prod_int then
          v_can_produce := false;
        end if;
      end loop;

      if not v_can_produce or v_prod_int <= 0 then
        perform public.emit_event('production_idle', c.id, jsonb_build_object('period', v_hour, 'reason', case when not v_can_produce then 'no_inputs' else 'no_output' end));
        continue;
      end if;

      for v_input in
        select ri.resource_code, ri.quantity,
               coalesce((select quantity from public.company_storage
                          where company_id = c.id and resource_code = ri.resource_code), 0) as have
          from public.recipe_inputs ri
          join public.recipes rc on rc.id = ri.recipe_id
         where rc.product_code = c.product_code
      loop
        update public.company_storage
           set quantity = quantity - ((v_input.quantity / greatest((select output_qty from public.recipes where product_code = c.product_code),1)) * v_prod_int)
         where company_id = c.id and resource_code = v_input.resource_code;
      end loop;

      v_capacity := c.storage_capacity;
      select coalesce(quantity,0) into v_stored from public.company_storage
       where company_id = c.id and resource_code = c.product_code;
      v_lost := greatest(0, coalesce(v_stored,0) + v_prod_int - v_capacity);
      insert into public.company_storage(company_id, resource_code, quantity)
      values (c.id, c.product_code, least(v_prod_int, v_capacity))
      on conflict (company_id, resource_code) do update
        set quantity = least(public.company_storage.quantity + excluded.quantity, v_capacity);

      insert into public.production_history(company_id, tick_id, product_code, produced, consumed, lost, wages_paid)
      values (c.id, v_tick, c.product_code, v_prod_int, 0, v_lost, v_wage_total);

      -- 5. company production tax
      v_rate := public.tax_rate(c_owner_country(c.id), 'company_production');
      v_tax := round(v_prod_int * (select base_price from public.resources where code = c.product_code) * v_rate)::bigint;
      if v_tax > 0 and public.wallet_balance('company', c.id) >= v_tax then
        perform public.move_money('company', c.id, 'country', c_owner_country(c.id), v_tax,
          'production_tax', c.id, 'ptax:' || c.id::text || ':' || v_hour::text);
      end if;

      perform public.record_mission_event(c.owner_id, 'produce', v_prod_int, c.id);
      perform public.award_xp(c.owner_id, public.cfg_i('xp_production_tick'), 'production');
    end loop;
    perform public.tick_checkpoint(v_tick, 'wages_production', v_rows);

    -- 6. player employment contracts: wages paid by the company to the player
    for c in select * from public.employment_contracts where status = 'active' for update loop
      if public.wallet_balance('company', c.company_id) >= c.wage then
        v_rate := public.tax_rate(c_owner_country(c.company_id), 'income');
        v_tax := round(c.wage * v_rate)::bigint;
        perform public.post_transaction('employment_wage', c.id, 'empwage:' || c.id::text || ':' || v_hour::text,
          jsonb_build_array(
            jsonb_build_object('wallet', public.wallet_of('company', c.company_id), 'amount', -c.wage),
            jsonb_build_object('wallet', public.wallet_of('player', c.player_id), 'amount', c.wage - v_tax),
            jsonb_build_object('wallet', public.wallet_of('country', c_owner_country(c.company_id)), 'amount', v_tax)
          ), jsonb_build_object('period', v_hour));
      end if;
    end loop;

    -- 7. happiness every six hours
    if extract(hour from v_hour)::int % 6 = 0 then
      update public.company_employees emp
         set happiness = least(100, greatest(0, emp.happiness + case
              when coalesce((select wage_arrears from public.companies co where co.id = emp.company_id), 0) > 0 then -5
              else 2 end))
       where emp.status = 'active';
    end if;

    -- 8. market price snapshot
    insert into public.market_price_history(resource_code, price, volume, period_start)
    select f.resource_code, round(avg(f.price))::bigint, sum(f.quantity), v_hour
      from public.market_fills f
     where f.created_at >= v_hour and f.created_at < v_hour + interval '1 hour'
     group by f.resource_code
    on conflict (resource_code, period_start) do nothing;

    perform public.tick_market_desk();

    v_result := jsonb_build_object('period', v_hour, 'companies', v_rows, 'desk_orders', 0);
    perform public.tick_finish(v_tick, 'done', null);
    return v_result;
  exception when others then
    perform public.tick_finish(v_tick, 'failed', sqlerrm);
    insert into public.system_errors(tick_id, subsystem, error_code, details)
    values (v_tick, 'hourly', 'exception', jsonb_build_object('message', sqlerrm));
    raise;
  end;
end $function$
;

CREATE OR REPLACE FUNCTION public.preview_production(p_company uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c public.companies;
  v_prod numeric; v_happy numeric; v_mgr numeric; v_spec numeric; v_region numeric;
  v_occupied boolean; v_core boolean; v_out numeric; v_recipe numeric;
  v_inputs jsonb;
begin
  select * into c from public.companies where id = p_company;
  if not found then return '{}'::jsonb; end if;

  select coalesce(avg(production),0), coalesce(avg(happiness),0) into v_prod, v_happy
    from public.company_employees where company_id = p_company and status = 'active';

  select least(coalesce(sum(management_level),0) * public.cfg_n('manager_bonus_per_level'), public.cfg_n('manager_bonus_max'))
    into v_mgr from public.company_managers where company_id = p_company and status = 'active';
  v_mgr := coalesce(v_mgr,0);

  select coalesce(max(bonus),0) into v_spec from public.employee_specialization
   where employee_id in (select id from public.company_employees where company_id = p_company and status = 'active');
  v_spec := coalesce(v_spec,0);

  select
    exists (select 1 from public.regions r where r.id = c.region_id and r.current_controller_id <> r.country_core_id),
    exists (select 1 from public.regions r where r.id = c.region_id and r.current_controller_id = r.country_core_id)
  into v_occupied, v_core;

  v_region := 0;
  if v_core then v_region := v_region + public.cfg_n('core_region_bonus'); end if;
  if v_occupied then v_region := v_region + public.cfg_n('occupied_penalty'); end if;
  v_region := v_region + coalesce((select infrastructure * public.cfg_n('infrastructure_bonus_per_level')
                                     from public.regions where id = c.region_id), 0);

  v_out := (v_prod / 4) * (1 + v_mgr) * (v_happy / 100) * (1 + v_spec) * (1 + v_region)
            * public.production_skill_factor(c.owner_id);

  select coalesce(output_qty,1) into v_recipe from public.recipes where product_code = c.product_code;
  v_recipe := coalesce(v_recipe,1);

  select coalesce(jsonb_agg(jsonb_build_object(
      'code', ri.resource_code,
      'name', (select name_ar from public.resources where code = ri.resource_code),
      'needed_per_hour', round((ri.quantity / v_recipe) * floor(v_out), 2),
      'have', coalesce((select quantity from public.company_storage
                         where company_id = c.id and resource_code = ri.resource_code), 0)
    )), '[]'::jsonb)
    into v_inputs
    from public.recipe_inputs ri join public.recipes rc on rc.id = ri.recipe_id
   where rc.product_code = c.product_code;

  return jsonb_build_object(
    'output_per_hour', floor(v_out),
    'remainder', c.production_remainder,
    'wage_bill', coalesce((select sum(wage) from public.company_employees where company_id = c.id and status = 'active'),0)
                 + coalesce((select sum(salary) from public.company_managers where company_id = c.id and status = 'active'),0),
    'manager_bonus', v_mgr, 'specialization_bonus', v_spec, 'region_bonus', round(v_region,4),
    'production_skill_bonus', public.production_skill_factor(c.owner_id),
    'production_skill_value', public.player_skill_value(c.owner_id, 'production'),
    'inputs', v_inputs,
    'storage_capacity', c.storage_capacity
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.cmd_take_manager_job(p_listing uuid, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.players; v_prev jsonb; l public.manager_listings; v_mgr uuid; v_level int;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'take_manager_job', p_key);
  if v_prev is not null then return v_prev; end if;

  select * into l from public.manager_listings where id = p_listing and status = 'open';
  if not found then raise exception 'listing_closed'; end if;
  if exists (select 1 from public.companies where id = l.company_id and owner_id = p.id) then
    raise exception 'cannot_manage_own_company';
  end if;
  if exists (select 1 from public.company_managers where company_id = l.company_id and status = 'active') then
    raise exception 'manager_already_hired';
  end if;

  select coalesce(level,0) into v_level from public.player_skill_levels where player_id = p.id and skill_code = 'management';

  insert into public.company_managers(company_id, player_id, management_level, salary)
  values (l.company_id, p.id, coalesce(v_level,0), l.salary) returning id into v_mgr;

  update public.manager_listings set status = 'closed', player_id = p.id where id = p_listing;
  perform public.audit(p.id, 'manager_hired', 'company', l.company_id, jsonb_build_object('salary', l.salary));
  return public.receipt_put(p.id, 'take_manager_job', p_key, jsonb_build_object('ok', true, 'manager_id', v_mgr));
end $function$
;

commit;
