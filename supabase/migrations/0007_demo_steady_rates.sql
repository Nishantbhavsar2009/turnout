-- Demo: coordinators reply first, then exactly 86% of simulated volunteers say yes and 95% of confirmed arrive
-- so every demo tells the same story.
CREATE OR REPLACE FUNCTION public.demo_simulate(p_slug text, p_token text, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d public.drives; v_n int := 0; v_vol uuid; v_squad uuid; rec record; vrow public.volunteers;
begin
  d := _admin(p_slug, p_token);
  if not d.is_demo then raise exception 'TO_FORBIDDEN'; end if;

  if p_kind = 'replies' then
    update volunteers set status = 'confirmed'
      where id in (select t.id from (
        select v.id, row_number() over (order by exists(select 1 from squad_roles r where r.volunteer_id = v.id and r.role_key = 'coordinator') desc, hashtext(v.id::text || 'r')) as rn, count(*) over () as c
        from volunteers v where v.drive_id = d.id and v.is_simulated and v.status = 'registered' and v.squad_id is not null) t
        where t.rn <= ceil(t.c * 0.86));
    get diagnostics v_n = row_count;
    update squad_roles r set state = 'accepted'
      from volunteers v where v.id = r.volunteer_id and v.drive_id = d.id and v.status = 'confirmed' and r.state = 'suggested'
        and (r.role_key = 'coordinator' or (hashtext(r.id::text) % 100 + 100) % 100 < 80);
    update squads s set coordinator_id = r.volunteer_id from squad_roles r
      where r.squad_id = s.id and r.role_key = 'coordinator' and r.state = 'accepted' and s.drive_id = d.id;
    select v.id into v_vol from volunteers v where v.drive_id = d.id and 'ride' = any(v.needs) and v.status <> 'cancelled'
      and not exists(select 1 from help_requests h where h.volunteer_id = v.id) order by v.created_at limit 1;
    if v_vol is not null then
      insert into help_requests(drive_id, volunteer_id, kind, note)
      values (d.id, v_vol, 'ride', 'My parents can drop me only till the main road. Is anyone coming from my area?');
    end if;
    select v.id into v_vol from volunteers v where v.drive_id = d.id and v.experience = 'first_time' and v.status = 'registered'
      and not exists(select 1 from help_requests h where h.volunteer_id = v.id) order by v.name desc limit 1;
    if v_vol is not null then
      insert into help_requests(drive_id, volunteer_id, kind, note)
      values (d.id, v_vol, 'supplies', 'I don''t have gloves. Will there be spare ones?');
    end if;
    perform _log(d.id, 'sim', v_n || ' simulated volunteers replied that they are coming');
  elsif p_kind = 'cancel' then
    select s.id into v_squad from squads s where s.drive_id = d.id
      order by (select count(*) from volunteers v where v.squad_id = s.id and v.status <> 'cancelled'), s.position limit 1;
    for rec in
      (select v.id, v.name from volunteers v join squad_roles r on r.volunteer_id = v.id and r.role_key = 'coordinator'
        where v.squad_id = v_squad and v.status <> 'cancelled' limit 1)
      union all
      (select v.id, v.name from volunteers v where v.squad_id = v_squad and v.status <> 'cancelled'
        and not exists(select 1 from squad_roles r where r.volunteer_id = v.id and r.role_key = 'coordinator')
        and (select count(*) from volunteers g where g.group_code = v.group_code and g.drive_id = d.id) = 1
        order by v.name limit 1)
    loop
      update volunteers set status = 'cancelled', cancel_reason = 'Family function came up, sorry!' where id = rec.id;
      perform _release_roles(rec.id);
      perform _log(d.id, 'cancel', _short(rec.name) || ' can''t make it (simulated)');
      v_n := v_n + 1;
    end loop;
  elsif p_kind = 'arrivals' then
    for vrow in select v.* from volunteers v where v.id in (select t.id from (
        select x.id, row_number() over (order by hashtext(x.id::text || 'a')) as rn, count(*) over () as c
        from volunteers x where x.drive_id = d.id and x.status = 'confirmed'
          and not exists(select 1 from checkins c where c.volunteer_id = x.id)) t
        where t.rn <= round(t.c * 0.95)) loop
      perform _checkin(d, vrow, 'qr');
      v_n := v_n + 1;
    end loop;
  elsif p_kind = 'feedback' then
    insert into feedback(volunteer_id, drive_id, team_score, come_again, note)
    select x.volunteer_id, d.id, 3 + (abs(hashtext(x.volunteer_id::text)) % 3),
      (array['yes','yes','yes','maybe'])[1 + abs(hashtext(x.volunteer_id::text || 'f')) % 4],
      coalesce((array[
        'Knowing my squad before the day made it easy to come.',
        'Meeting near home meant my parents were fine with me going.',
        'Could we get more dustbins near the exit gate?',
        'Our coordinator kept us together. Would join the same squad again.',
        'The gloves ran out at our point by 8.',
        'First drive for me. Felt less awkward with a small group.',
        'Start 30 minutes earlier next time, it got hot.'
      ])[x.rn::int], '')
    from (select c.volunteer_id, row_number() over (order by v.name) as rn
          from checkins c join volunteers v on v.id = c.volunteer_id
          where c.drive_id = d.id and v.is_simulated) x
    on conflict do nothing;
    get diagnostics v_n = row_count;
    update drives set metric_values = '{"waste": 64, "bags": 31}' where id = d.id and metric_values = '{}';
  else
    raise exception 'TO_BAD_INPUT';
  end if;
  return jsonb_build_object('ok', true, 'count', v_n);
end $function$;
