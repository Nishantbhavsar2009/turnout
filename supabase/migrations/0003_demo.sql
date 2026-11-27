-- Isolated, expiring demo drives with fictional volunteers. Demo-only RPCs refuse real drives.

create or replace function public.demo_create() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_token text := _tok(); v_slug text; v_id uuid; rec record; g1 text := lower(_code(8)); g2 text := lower(_code(8));
  g3 text := lower(_code(8)); g4 text := lower(_code(8));
begin
  delete from drives where is_demo and expires_at < now();
  if (select count(*) from drives where is_demo) >= 300 then raise exception 'TO_BUSY'; end if;
  v_slug := 'demo-' || lower(_code(6));
  insert into drives(slug, title, org_name, mission, description, location, starts_at, ends_at, areas, squad_size,
                     metrics, baseline, is_demo, expires_at, admin_token_hash)
  values (v_slug, 'Sursagar Lake Clean-up', 'Demo Volunteer Club',
    'Clear plastic and litter from the lake promenade before the weekend crowd.',
    'A two-hour morning drive. Gloves and bags provided at the meeting points. This is a demo drive with fictional volunteers.',
    'Sursagar Lake, Vadodara', date_trunc('hour', now()) + interval '2 days' + interval '7 hours',
    date_trunc('hour', now()) + interval '2 days' + interval '9 hours',
    array['Alkapuri','Fatehgunj','Gotri','Manjalpur'], 5,
    '[{"key":"waste","label":"Waste collected","unit":"kg"},{"key":"bags","label":"Bags filled","unit":"bags"}]',
    '{"label":"Example: a previous drive without squads","registered":50,"attended":25}',
    true, now() + interval '24 hours', _hash(v_token))
  returning id into v_id;

  for rec in select * from (values
    ('Aanya Mehta','Alkapuri','led_before','{first_aid,outreach}',true,'{}','full',null),
    ('Kabir Desai','Alkapuri','been_before','{logistics}',false,'{}','full',null),
    ('Ishita Rao','Alkapuri','first_time','{photos}',false,'{}','full','g1'),
    ('Neel Joshi','Alkapuri','first_time','{heavy_lifting}',false,'{}','full','g1'),
    ('Tara Iyer','Alkapuri','first_time','{}',false,'{ride}','first_half',null),
    ('Rohan Trivedi','Fatehgunj','led_before','{logistics,heavy_lifting}',true,'{}','full',null),
    ('Sana Qureshi','Fatehgunj','been_before','{first_aid}',false,'{}','full',null),
    ('Vivaan Shah','Fatehgunj','first_time','{photos,outreach}',false,'{}','full','g2'),
    ('Anika Shah','Fatehgunj','first_time','{}',false,'{}','full','g2'),
    ('Arjun Nair','Fatehgunj','first_time','{local_language}',false,'{supplies}','full',null),
    ('Meera Pandya','Gotri','been_before','{outreach,local_language}',true,'{}','full',null),
    ('Dhruv Amin','Gotri','first_time','{heavy_lifting}',false,'{ride}','full',null),
    ('Riya Kapoor','Gotri','first_time','{photos}',false,'{}','second_half','g3'),
    ('Aditi Kapoor','Gotri','first_time','{}',false,'{}','second_half','g3'),
    ('Kian Kapoor','Gotri','first_time','{logistics}',false,'{}','second_half','g3'),
    ('Zoya Sheikh','Gotri','been_before','{first_aid,photos}',false,'{accessibility}','full',null),
    ('Parth Vyas','Manjalpur','led_before','{logistics,outreach}',false,'{}','full',null),
    ('Diya Solanki','Manjalpur','been_before','{local_language}',false,'{}','full','g4'),
    ('Om Solanki','Manjalpur','first_time','{heavy_lifting}',false,'{}','full','g4'),
    ('Nisha Parmar','Manjalpur','first_time','{first_aid}',false,'{ride}','full',null),
    ('Yash Bhatt','Manjalpur','been_before','{photos,heavy_lifting}',false,'{}','first_half',null),
    ('Kavya Rana','Alkapuri','first_time','{outreach}',false,'{quiet_task}','full',null),
    ('Harsh Modi','Fatehgunj','been_before','{heavy_lifting}',false,'{}','full',null)
  ) as t(name, area, exp, skills, ride, needs, avail, grp) loop
    insert into volunteers(drive_id, name, area, experience, skills, offers_ride, needs, availability, group_code,
                           token_hash, checkin_code, is_simulated, created_at)
    values (v_id, rec.name, rec.area, rec.exp, rec.skills::text[], rec.ride, rec.needs::text[], rec.avail,
            case rec.grp when 'g1' then g1 when 'g2' then g2 when 'g3' then g3 when 'g4' then g4 else lower(_code(8)) end,
            _hash(_tok()), _code(10), true, now() - interval '3 days' + (random() * interval '2 days'));
  end loop;
  perform _log(v_id, 'created', 'Demo drive created with 23 fictional volunteers');
  return jsonb_build_object('slug', v_slug, 'admin_token', v_token);
end $$;

-- Demo only: mint a fresh personal link for any demo volunteer so the judge can see their view.
create or replace function public.demo_view_as(p_slug text, p_token text, p_volunteer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; v_new text := _tok();
begin
  d := _admin(p_slug, p_token);
  if not d.is_demo then raise exception 'TO_FORBIDDEN'; end if;
  update volunteers set token_hash = _hash(v_new) where id = p_volunteer and drive_id = d.id;
  if not found then raise exception 'TO_BAD_INPUT'; end if;
  return jsonb_build_object('token', v_new);
end $$;

-- Demo only: simulate realistic responses from fictional volunteers.
create or replace function public.demo_simulate(p_slug text, p_token text, p_kind text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; v_n int := 0; v_vol uuid; rec record;
begin
  d := _admin(p_slug, p_token);
  if not d.is_demo then raise exception 'TO_FORBIDDEN'; end if;

  if p_kind = 'replies' then
    update volunteers set status = 'confirmed'
      where drive_id = d.id and is_simulated and status = 'registered' and squad_id is not null
        and (hashtext(id::text || 'r') % 100 + 100) % 100 < 78;
    get diagnostics v_n = row_count;
    update squad_roles r set state = 'accepted'
      from volunteers v where v.id = r.volunteer_id and v.drive_id = d.id and v.status = 'confirmed' and r.state = 'suggested'
        and (hashtext(r.id::text) % 100 + 100) % 100 < 80;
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
    perform _log(d.id, 'sim', v_n || ' simulated volunteers confirmed');
  elsif p_kind = 'cancel' then
    select v.* into rec from volunteers v join squad_roles r on r.volunteer_id = v.id and r.role_key = 'coordinator'
      where v.drive_id = d.id and v.is_simulated and v.status <> 'cancelled' order by v.name limit 1;
    if rec.id is null then
      select v.* into rec from volunteers v where v.drive_id = d.id and v.is_simulated and v.status <> 'cancelled' order by v.name limit 1;
    end if;
    if rec.id is not null then
      update volunteers set status = 'cancelled', cancel_reason = 'Family function came up, sorry!' where id = rec.id;
      perform _release_roles(rec.id);
      perform _log(d.id, 'cancel', _short(rec.name) || ' can''t make it (simulated)');
      v_n := 1;
    end if;
  elsif p_kind = 'arrivals' then
    for rec in select v.* from volunteers v where v.drive_id = d.id and v.status = 'confirmed'
        and not exists(select 1 from checkins c where c.volunteer_id = v.id)
        and (hashtext(v.id::text || 'a') % 100 + 100) % 100 < 88 loop
      perform _checkin(d, rec::public.volunteers, 'qr');
      v_n := v_n + 1;
    end loop;
  elsif p_kind = 'feedback' then
    insert into feedback(volunteer_id, drive_id, team_score, come_again, note)
    select c.volunteer_id, d.id, 3 + (abs(hashtext(c.volunteer_id::text)) % 3),
      (array['yes','yes','yes','maybe'])[1 + abs(hashtext(c.volunteer_id::text || 'f')) % 4],
      (array['Knowing my squad before the day made it easy to come.','More dustbins at the exit please.','',
             'Loved having a meeting point near home.'])[1 + abs(hashtext(c.volunteer_id::text || 'n')) % 4]
    from checkins c join volunteers v on v.id = c.volunteer_id where c.drive_id = d.id and v.is_simulated
    on conflict do nothing;
    get diagnostics v_n = row_count;
    update drives set metric_values = '{"waste": 64, "bags": 31}' where id = d.id and metric_values = '{}';
  else
    raise exception 'TO_BAD_INPUT';
  end if;
  return jsonb_build_object('ok', true, 'count', v_n);
end $$;

revoke execute on function public.demo_create(), public.demo_view_as(text, text, uuid), public.demo_simulate(text, text, text) from public;
grant execute on function public.demo_create(), public.demo_view_as(text, text, uuid), public.demo_simulate(text, text, text) to anon;
