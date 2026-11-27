-- Turnout RPC layer. Every function is SECURITY DEFINER, checks a capability token, and is the only path to data.
-- Errors are raised as 'TO_<CODE>' so the app can map them to friendly messages.

-- ───────────── helpers (not exposed) ─────────────
create or replace function public._tok() returns text language sql volatile set search_path = public, pg_temp as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
$$;

create or replace function public._hash(t text) returns text language sql immutable set search_path = public, pg_temp as $$
  select encode(sha256(convert_to(coalesce(t, ''), 'utf8')), 'hex');
$$;

create or replace function public._code(n int) returns text language sql volatile set search_path = public, pg_temp as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '')
  from (select extensions.gen_random_bytes(n) b) x, generate_series(0, n - 1) i;
$$;

create or replace function public._short(n text) returns text language sql immutable set search_path = public, pg_temp as $$
  select case when position(' ' in trim(n)) > 0
    then split_part(trim(n), ' ', 1) || ' ' || left(split_part(trim(n), ' ', 2), 1) || '.'
    else trim(n) end;
$$;

create or replace function public._clean(t text, maxlen int) returns text language sql immutable set search_path = public, pg_temp as $$
  select left(regexp_replace(trim(coalesce(t, '')), '\s+', ' ', 'g'), maxlen);
$$;

create or replace function public._admin(p_slug text, p_token text) returns public.drives
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  select * into d from drives where slug = p_slug and admin_token_hash = _hash(p_token);
  if not found then raise exception 'TO_FORBIDDEN'; end if;
  if d.is_demo and d.expires_at < now() then raise exception 'TO_EXPIRED'; end if;
  return d;
end $$;

create or replace function public._vol(p_token text) returns public.volunteers
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v public.volunteers;
begin
  select * into v from volunteers where token_hash = _hash(p_token);
  if not found then raise exception 'TO_NOT_FOUND'; end if;
  return v;
end $$;

create or replace function public._log(p_drive uuid, p_kind text, p_text text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into activity(drive_id, kind, text) values (p_drive, p_kind, left(p_text, 200));
$$;

create or replace function public._drive_public(d public.drives) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'slug', d.slug, 'title', d.title, 'org_name', d.org_name, 'mission', d.mission,
    'description', d.description, 'location', d.location, 'starts_at', d.starts_at, 'ends_at', d.ends_at,
    'areas', to_jsonb(d.areas), 'squad_size', d.squad_size, 'checklist', to_jsonb(d.checklist),
    'is_demo', d.is_demo,
    'signed_up', (select count(*) from volunteers v where v.drive_id = d.id and v.status <> 'cancelled' and not v.is_walkin),
    'squads_formed', exists(select 1 from squads s where s.drive_id = d.id)
  );
$$;

create or replace function public._release_roles(p_vol uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update squads set coordinator_id = null where coordinator_id = p_vol;
  update squad_roles set volunteer_id = null, state = 'open' where volunteer_id = p_vol;
end $$;

-- ───────────── organizer: create ─────────────
create or replace function public.create_drive(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_token text := _tok();
  v_slug text;
  v_areas text[];
  v_title text := _clean(p->>'title', 90);
  v_org text := _clean(p->>'org_name', 80);
  v_start timestamptz;
  v_size int := coalesce((p->>'squad_size')::int, 5);
begin
  delete from drives where is_demo and expires_at < now();
  if char_length(v_title) < 3 then raise exception 'TO_TITLE'; end if;
  if char_length(v_org) < 2 then raise exception 'TO_ORG'; end if;
  begin v_start := (p->>'starts_at')::timestamptz; exception when others then raise exception 'TO_DATE'; end;
  if v_start is null then raise exception 'TO_DATE'; end if;
  select coalesce(array_agg(distinct a), '{}') into v_areas
    from (select _clean(x, 40) a from jsonb_array_elements_text(coalesce(p->'areas', '[]')) x) s where a <> '';
  if cardinality(v_areas) < 1 or cardinality(v_areas) > 8 then raise exception 'TO_AREAS'; end if;
  if v_size < 3 or v_size > 8 then raise exception 'TO_SIZE'; end if;
  v_slug := trim(both '-' from left(regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g'), 40)) || '-' || lower(_code(4));
  insert into drives(slug, title, org_name, mission, description, location, starts_at, ends_at, areas, squad_size, admin_token_hash)
  values (v_slug, v_title, v_org, _clean(p->>'mission', 280), left(coalesce(p->>'description', ''), 1000),
          _clean(p->>'location', 160), v_start, nullif(p->>'ends_at', '')::timestamptz, v_areas, v_size, _hash(v_token));
  perform _log((select id from drives where slug = v_slug), 'created', 'Drive created');
  return jsonb_build_object('slug', v_slug, 'admin_token', v_token);
end $$;

-- ───────────── public ─────────────
create or replace function public.public_drive(p_slug text, p_group text default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d public.drives; v_host text;
begin
  select * into d from drives where slug = p_slug;
  if not found or (d.is_demo and d.expires_at < now()) then raise exception 'TO_NOT_FOUND'; end if;
  if p_group is not null then
    select split_part(name, ' ', 1) into v_host from volunteers
      where drive_id = d.id and group_code = p_group order by created_at limit 1;
  end if;
  return _drive_public(d) || jsonb_build_object('group_host', v_host);
end $$;

create or replace function public.signup(p_slug text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d public.drives; v_token text := _tok(); v_group text; v_name text := _clean(p->>'name', 60);
  v_area text := _clean(p->>'area', 40); v_skills text[]; v_needs text[];
begin
  select * into d from drives where slug = p_slug;
  if not found or (d.is_demo and d.expires_at < now()) then raise exception 'TO_NOT_FOUND'; end if;
  if coalesce(d.ends_at, d.starts_at + interval '12 hours') < now() then raise exception 'TO_CLOSED'; end if;
  if char_length(v_name) < 1 then raise exception 'TO_NAME'; end if;
  if not (v_area = any(d.areas)) then raise exception 'TO_AREA'; end if;
  if (select count(*) from volunteers where drive_id = d.id) >= 500 then raise exception 'TO_FULL'; end if;
  select coalesce(array_agg(distinct s), '{}') into v_skills from jsonb_array_elements_text(coalesce(p->'skills', '[]')) s
    where s in ('first_aid','photos','logistics','outreach','heavy_lifting','local_language');
  select coalesce(array_agg(distinct s), '{}') into v_needs from jsonb_array_elements_text(coalesce(p->'needs', '[]')) s
    where s in ('ride','supplies','accessibility','quiet_task');
  v_group := nullif(p->>'group_code', '');
  if v_group is null or not exists(select 1 from volunteers where drive_id = d.id and group_code = v_group) then
    v_group := lower(_code(8));
  end if;
  insert into volunteers(drive_id, name, contact, area, availability, experience, skills, offers_ride, needs, needs_note,
                         share_contact, group_code, token_hash, checkin_code)
  values (d.id, v_name, _clean(p->>'contact', 120), v_area,
          coalesce(nullif(p->>'availability', ''), 'full'), coalesce(nullif(p->>'experience', ''), 'first_time'),
          v_skills, coalesce((p->>'offers_ride')::boolean, false), v_needs, _clean(p->>'needs_note', 280),
          coalesce((p->>'share_contact')::boolean, false), v_group, _hash(v_token), _code(10));
  perform _log(d.id, 'signup', _short(v_name) || ' signed up');
  return jsonb_build_object('token', v_token);
end $$;

-- ───────────── volunteer ─────────────
create or replace function public.vol_state(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v public.volunteers; d public.drives; s public.squads; r jsonb;
begin
  v := _vol(p_token);
  select * into d from drives where id = v.drive_id;
  if d.is_demo and d.expires_at < now() then raise exception 'TO_EXPIRED'; end if;
  select * into s from squads where id = v.squad_id;
  r := jsonb_build_object(
    'drive', _drive_public(d),
    'me', jsonb_build_object(
      'id', v.id, 'name', v.name, 'short', _short(v.name), 'area', v.area, 'status', v.status,
      'availability', v.availability, 'experience', v.experience, 'skills', to_jsonb(v.skills),
      'offers_ride', v.offers_ride, 'needs', to_jsonb(v.needs), 'share_contact', v.share_contact,
      'group_code', v.group_code, 'checkin_code', v.checkin_code, 'checked_items', to_jsonb(v.checked_items),
      'reasons', v.reasons, 'squad_note', v.squad_note,
      'checked_in_at', (select at from checkins c where c.volunteer_id = v.id),
      'feedback_given', exists(select 1 from feedback f where f.volunteer_id = v.id)),
    'help', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'kind', h.kind, 'note', h.note, 'status', h.status,
              'reply', h.reply, 'created_at', h.created_at) order by h.created_at desc)
              from help_requests h where h.volunteer_id = v.id), '[]'),
    'group_size', (select count(*) from volunteers x where x.drive_id = d.id and x.group_code = v.group_code and x.status <> 'cancelled')
  );
  if s.id is not null then
    r := r || jsonb_build_object(
      'squad', jsonb_build_object('id', s.id, 'name', s.name, 'mission', s.mission, 'meeting_point', s.meeting_point),
      'mates', coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'short', _short(m.name), 'area', m.area, 'experience', m.experience, 'is_me', m.id = v.id,
          'confirmed', m.status = 'confirmed', 'offers_ride', m.offers_ride, 'skills', to_jsonb(m.skills),
          'contact', case when m.share_contact and v.share_contact then m.contact else null end,
          'items', cardinality(m.checked_items)) order by m.created_at)
        from volunteers m where m.squad_id = s.id and m.status <> 'cancelled'), '[]'),
      'roles', coalesce((select jsonb_agg(jsonb_build_object('id', ro.id, 'role_key', ro.role_key, 'state', ro.state,
          'holder', (select _short(name) from volunteers h where h.id = ro.volunteer_id),
          'is_me', ro.volunteer_id = v.id) order by ro.role_key)
        from squad_roles ro where ro.squad_id = s.id), '[]'),
      'item_counts', coalesce((select jsonb_object_agg(it, (select count(*) from volunteers m
          where m.squad_id = s.id and m.status <> 'cancelled' and it = any(m.checked_items))) from unnest(d.checklist) it), '{}')
    );
  end if;
  return r;
end $$;

create or replace function public.vol_set_status(p_token text, p_status text, p_reason text default '') returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers;
begin
  v := _vol(p_token);
  if p_status not in ('registered','confirmed','cancelled') then raise exception 'TO_BAD_INPUT'; end if;
  if exists(select 1 from checkins where volunteer_id = v.id) then raise exception 'TO_CHECKED_IN'; end if;
  update volunteers set status = p_status, cancel_reason = case when p_status = 'cancelled' then _clean(p_reason, 280) else '' end
    where id = v.id;
  if p_status = 'cancelled' then
    perform _release_roles(v.id);
    perform _log(v.drive_id, 'cancel', _short(v.name) || ' can''t make it');
  elsif p_status = 'confirmed' then
    perform _log(v.drive_id, 'confirm', _short(v.name) || ' confirmed');
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vol_help(p_token text, p_kind text, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers;
begin
  v := _vol(p_token);
  if p_kind not in ('ride','supplies','timing','other') then raise exception 'TO_BAD_INPUT'; end if;
  if (select count(*) from help_requests where volunteer_id = v.id and status = 'open') >= 3 then raise exception 'TO_LIMIT'; end if;
  insert into help_requests(drive_id, volunteer_id, kind, note) values (v.drive_id, v.id, p_kind, _clean(p_note, 400));
  perform _log(v.drive_id, 'help', _short(v.name) || ' asked for help (' || p_kind || ')');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vol_role(p_token text, p_role uuid, p_action text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers; ro public.squad_roles;
begin
  v := _vol(p_token);
  select * into ro from squad_roles where id = p_role and squad_id = v.squad_id;
  if not found or v.status = 'cancelled' then raise exception 'TO_FORBIDDEN'; end if;
  if p_action = 'accept' then
    if ro.volunteer_id is distinct from v.id then raise exception 'TO_TAKEN'; end if;
    update squad_roles set state = 'accepted' where id = ro.id;
  elsif p_action = 'claim' then
    if ro.volunteer_id is not null and ro.state = 'accepted' then raise exception 'TO_TAKEN'; end if;
    if (select count(*) from squad_roles where volunteer_id = v.id and state = 'accepted') >= 2 then raise exception 'TO_LIMIT'; end if;
    update squad_roles set volunteer_id = v.id, state = 'accepted' where id = ro.id;
  elsif p_action = 'release' then
    if ro.volunteer_id is distinct from v.id then raise exception 'TO_FORBIDDEN'; end if;
    update squad_roles set volunteer_id = null, state = 'open' where id = ro.id;
  else raise exception 'TO_BAD_INPUT'; end if;
  update squads s set coordinator_id = (select volunteer_id from squad_roles where squad_id = s.id and role_key = 'coordinator' and state = 'accepted')
    where s.id = v.squad_id;
  if p_action <> 'release' then perform _log(v.drive_id, 'role', _short(v.name) || ' took the ' || ro.role_key || ' role'); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vol_check_item(p_token text, p_item text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers; d public.drives;
begin
  v := _vol(p_token);
  select * into d from drives where id = v.drive_id;
  if not (p_item = any(d.checklist)) then raise exception 'TO_BAD_INPUT'; end if;
  update volunteers set checked_items = case when p_on then array(select distinct unnest(checked_items || p_item))
    else array_remove(checked_items, p_item) end where id = v.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vol_feedback(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers;
begin
  v := _vol(p_token);
  if not exists(select 1 from checkins where volunteer_id = v.id) then raise exception 'TO_NOT_CHECKED_IN'; end if;
  insert into feedback(volunteer_id, drive_id, team_score, come_again, note)
  values (v.id, v.drive_id, (p->>'team_score')::int, p->>'come_again', _clean(p->>'note', 500))
  on conflict (volunteer_id) do update set team_score = excluded.team_score, come_again = excluded.come_again, note = excluded.note;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── organizer ─────────────
create or replace function public.admin_state(p_slug text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  d := _admin(p_slug, p_token);
  return jsonb_build_object(
    'drive', _drive_public(d) || jsonb_build_object('id', d.id, 'metrics', d.metrics, 'metric_values', d.metric_values,
      'baseline', d.baseline, 'report_published', d.report_published, 'squads_seed', d.squads_seed, 'expires_at', d.expires_at),
    'volunteers', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'contact', v.contact, 'area', v.area,
        'availability', v.availability, 'experience', v.experience, 'skills', to_jsonb(v.skills), 'offers_ride', v.offers_ride,
        'needs', to_jsonb(v.needs), 'needs_note', v.needs_note, 'group_code', v.group_code, 'status', v.status,
        'cancel_reason', v.cancel_reason, 'squad_id', v.squad_id, 'reasons', v.reasons, 'checked_items', to_jsonb(v.checked_items),
        'checkin_code', v.checkin_code, 'is_walkin', v.is_walkin, 'is_simulated', v.is_simulated, 'created_at', v.created_at)
        order by v.created_at) from volunteers v where v.drive_id = d.id), '[]'),
    'squads', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'mission', s.mission,
        'meeting_point', s.meeting_point, 'coordinator_id', s.coordinator_id, 'conflicts', s.conflicts, 'position', s.position)
        order by s.position) from squads s where s.drive_id = d.id), '[]'),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'squad_id', r.squad_id, 'role_key', r.role_key,
        'volunteer_id', r.volunteer_id, 'state', r.state)) from squad_roles r join squads s on s.id = r.squad_id where s.drive_id = d.id), '[]'),
    'help', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'volunteer_id', h.volunteer_id, 'kind', h.kind, 'note', h.note,
        'status', h.status, 'reply', h.reply, 'created_at', h.created_at) order by h.created_at desc)
        from help_requests h where h.drive_id = d.id), '[]'),
    'checkins', coalesce((select jsonb_agg(jsonb_build_object('volunteer_id', c.volunteer_id, 'at', c.at, 'method', c.method))
        from checkins c where c.drive_id = d.id), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('team_score', f.team_score, 'come_again', f.come_again, 'note', f.note))
        from feedback f where f.drive_id = d.id), '[]'),
    'activity', coalesce((select jsonb_agg(jsonb_build_object('kind', a.kind, 'text', a.text, 'at', a.at) order by a.at desc)
        from (select * from activity where drive_id = d.id order by at desc limit 40) a), '[]')
  );
end $$;

-- p_squads: [{name, mission, meeting_point, conflicts:[], members:[{id, reasons:[]}], roles:[{role_key, volunteer_id}]}]
create or replace function public.admin_apply_squads(p_slug text, p_token text, p_squads jsonb, p_seed int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; sq jsonb; m jsonb; ro jsonb; v_sid uuid; i int := 0;
begin
  d := _admin(p_slug, p_token);
  if jsonb_typeof(p_squads) <> 'array' or jsonb_array_length(p_squads) > 120 then raise exception 'TO_BAD_INPUT'; end if;
  update volunteers set squad_id = null, reasons = '[]', squad_note = '' where drive_id = d.id;
  delete from squads where drive_id = d.id;
  for sq in select * from jsonb_array_elements(p_squads) loop
    i := i + 1;
    insert into squads(drive_id, name, mission, meeting_point, conflicts, position)
    values (d.id, _clean(sq->>'name', 40), _clean(sq->>'mission', 200), _clean(sq->>'meeting_point', 120),
            coalesce(sq->'conflicts', '[]'), i) returning id into v_sid;
    for m in select * from jsonb_array_elements(coalesce(sq->'members', '[]')) loop
      update volunteers set squad_id = v_sid, reasons = coalesce(m->'reasons', '[]')
        where id = (m->>'id')::uuid and drive_id = d.id and status <> 'cancelled';
    end loop;
    insert into squad_roles(squad_id, role_key) select v_sid, k from unnest(array['coordinator','supplies','first_aid','photos']) k;
    for ro in select * from jsonb_array_elements(coalesce(sq->'roles', '[]')) loop
      update squad_roles set volunteer_id = (ro->>'volunteer_id')::uuid, state = 'suggested'
        where squad_id = v_sid and role_key = ro->>'role_key'
          and exists(select 1 from volunteers where id = (ro->>'volunteer_id')::uuid and squad_id = v_sid);
    end loop;
  end loop;
  update drives set squads_seed = p_seed where id = d.id;
  perform _log(d.id, 'squads', i || ' squads formed');
  return jsonb_build_object('ok', true, 'squads', i);
end $$;

-- p_moves: [{volunteer_id, squad_id, reasons?:[], note?}]
create or replace function public.admin_assign(p_slug text, p_token text, p_moves jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; m jsonb; v public.volunteers; v_sq uuid; v_name text;
begin
  d := _admin(p_slug, p_token);
  for m in select * from jsonb_array_elements(p_moves) loop
    select * into v from volunteers where id = (m->>'volunteer_id')::uuid and drive_id = d.id;
    if not found then raise exception 'TO_BAD_INPUT'; end if;
    v_sq := nullif(m->>'squad_id', '')::uuid;
    if v_sq is not null and not exists(select 1 from squads where id = v_sq and drive_id = d.id) then raise exception 'TO_BAD_INPUT'; end if;
    if v.squad_id is distinct from v_sq then
      update squad_roles set volunteer_id = null, state = 'open' where volunteer_id = v.id and squad_id = v.squad_id;
      update squads set coordinator_id = null where coordinator_id = v.id and id = v.squad_id;
      select name into v_name from squads where id = v_sq;
      update volunteers set squad_id = v_sq,
        reasons = case when m ? 'reasons' then m->'reasons' else reasons end,
        squad_note = case when v.squad_id is not null and v_sq is not null then 'The organizer moved you to ' || v_name || ' to keep squads balanced.' else '' end
      where id = v.id;
      perform _log(d.id, 'move', _short(v.name) || coalesce(' → ' || v_name, ' unassigned'));
    end if;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_update_squad(p_slug text, p_token text, p_squad uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  d := _admin(p_slug, p_token);
  update squads set
    name = coalesce(nullif(_clean(p->>'name', 40), ''), name),
    mission = case when p ? 'mission' then _clean(p->>'mission', 200) else mission end,
    meeting_point = case when p ? 'meeting_point' then _clean(p->>'meeting_point', 120) else meeting_point end
  where id = p_squad and drive_id = d.id;
  if not found then raise exception 'TO_BAD_INPUT'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- suggest (or clear) a role holder; the volunteer must accept
create or replace function public.admin_role(p_slug text, p_token text, p_role uuid, p_volunteer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; ro public.squad_roles;
begin
  d := _admin(p_slug, p_token);
  select r.* into ro from squad_roles r join squads s on s.id = r.squad_id where r.id = p_role and s.drive_id = d.id;
  if not found then raise exception 'TO_BAD_INPUT'; end if;
  if p_volunteer is not null and not exists(select 1 from volunteers where id = p_volunteer and squad_id = ro.squad_id and status <> 'cancelled') then
    raise exception 'TO_BAD_INPUT'; end if;
  update squad_roles set volunteer_id = p_volunteer, state = case when p_volunteer is null then 'open' else 'suggested' end where id = ro.id;
  if ro.role_key = 'coordinator' then update squads set coordinator_id = null where id = ro.squad_id; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_resolve_help(p_slug text, p_token text, p_help uuid, p_reply text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  d := _admin(p_slug, p_token);
  update help_requests set status = 'resolved', reply = _clean(p_reply, 400), resolved_at = now()
    where id = p_help and drive_id = d.id;
  if not found then raise exception 'TO_BAD_INPUT'; end if;
  perform _log(d.id, 'help_resolved', 'Help request resolved');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public._checkin(d public.drives, v public.volunteers, p_method text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_at timestamptz;
begin
  select at into v_at from checkins where volunteer_id = v.id;
  if found then
    return jsonb_build_object('status', 'already', 'at', v_at, 'name', v.name, 'slug', d.slug);
  end if;
  insert into checkins(volunteer_id, drive_id, method) values (v.id, d.id, p_method)
    on conflict (volunteer_id) do nothing returning at into v_at;
  if v_at is null then
    select at into v_at from checkins where volunteer_id = v.id;
    return jsonb_build_object('status', 'already', 'at', v_at, 'name', v.name, 'slug', d.slug);
  end if;
  perform _log(d.id, 'checkin', _short(v.name) || ' checked in');
  return jsonb_build_object('status', 'ok', 'at', v_at, 'name', v.name, 'slug', d.slug,
    'squad', (select name from squads where id = v.squad_id));
end $$;

-- organizer scans a volunteer's personal QR (code) — works from any drive admin session that owns the code
create or replace function public.admin_checkin_code(p_code text, p_tokens text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.volunteers; d public.drives;
begin
  select * into v from volunteers where checkin_code = upper(p_code);
  if not found then raise exception 'TO_NOT_FOUND'; end if;
  select * into d from drives where id = v.drive_id and admin_token_hash = any(array(select _hash(t) from unnest(p_tokens) t));
  if not found then raise exception 'TO_FORBIDDEN'; end if;
  return _checkin(d, v, 'qr');
end $$;

create or replace function public.admin_checkin(p_slug text, p_token text, p_volunteer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; v public.volunteers;
begin
  d := _admin(p_slug, p_token);
  select * into v from volunteers where id = p_volunteer and drive_id = d.id;
  if not found then raise exception 'TO_BAD_INPUT'; end if;
  return _checkin(d, v, 'manual');
end $$;

create or replace function public.admin_undo_checkin(p_slug text, p_token text, p_volunteer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  d := _admin(p_slug, p_token);
  delete from checkins where volunteer_id = p_volunteer and drive_id = d.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_walkin(p_slug text, p_token text, p_name text, p_area text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; v_id uuid;
begin
  d := _admin(p_slug, p_token);
  if char_length(_clean(p_name, 60)) < 1 then raise exception 'TO_NAME'; end if;
  insert into volunteers(drive_id, name, area, group_code, token_hash, checkin_code, is_walkin, status, is_simulated)
  values (d.id, _clean(p_name, 60), coalesce(nullif(_clean(p_area, 40), ''), d.areas[1]), lower(_code(8)), _hash(_tok()), _code(10),
          true, 'confirmed', d.is_demo) returning id into v_id;
  insert into checkins(volunteer_id, drive_id, method) values (v_id, d.id, 'walkin');
  perform _log(d.id, 'checkin', _short(p_name) || ' walked in');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_update_drive(p_slug text, p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.drives; v_list text[];
begin
  d := _admin(p_slug, p_token);
  if p ? 'checklist' then
    select coalesce(array_agg(x), '{}') into v_list from (select distinct _clean(e, 40) x from jsonb_array_elements_text(p->'checklist') e) s where x <> '';
    if cardinality(v_list) > 10 then raise exception 'TO_LIMIT'; end if;
  end if;
  if p ? 'metrics' and (jsonb_typeof(p->'metrics') <> 'array' or jsonb_array_length(p->'metrics') > 5) then raise exception 'TO_LIMIT'; end if;
  update drives set
    title = coalesce(nullif(_clean(p->>'title', 90), ''), title),
    mission = case when p ? 'mission' then _clean(p->>'mission', 280) else mission end,
    location = case when p ? 'location' then _clean(p->>'location', 160) else location end,
    description = case when p ? 'description' then left(p->>'description', 1000) else description end,
    checklist = case when p ? 'checklist' then v_list else checklist end,
    metrics = case when p ? 'metrics' then p->'metrics' else metrics end,
    metric_values = case when p ? 'metric_values' then p->'metric_values' else metric_values end,
    baseline = case when p ? 'baseline' then nullif(p->'baseline', 'null'::jsonb) else baseline end,
    report_published = case when p ? 'report_published' then (p->>'report_published')::boolean else report_published end
  where id = d.id;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── public report ─────────────
create or replace function public.public_report(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d public.drives;
begin
  select * into d from drives where slug = p_slug and report_published;
  if not found or (d.is_demo and d.expires_at < now()) then raise exception 'TO_NOT_FOUND'; end if;
  return jsonb_build_object(
    'drive', _drive_public(d) || jsonb_build_object('metrics', d.metrics, 'metric_values', d.metric_values, 'baseline', d.baseline),
    'registered', (select count(*) from volunteers where drive_id = d.id and not is_walkin),
    'confirmed', (select count(*) from volunteers where drive_id = d.id and status = 'confirmed' and not is_walkin),
    'attended', (select count(*) from checkins where drive_id = d.id),
    'walkins', (select count(*) from volunteers where drive_id = d.id and is_walkin),
    'squads', (select count(*) from squads where drive_id = d.id),
    'team_score', (select round(avg(team_score)::numeric, 1) from feedback where drive_id = d.id),
    'come_again', (select count(*) from feedback where drive_id = d.id and come_again = 'yes'),
    'feedback_count', (select count(*) from feedback where drive_id = d.id)
  );
end $$;

-- ───────────── permissions ─────────────
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_drive(jsonb), public.public_drive(text, text), public.signup(text, jsonb),
  public.vol_state(text), public.vol_set_status(text, text, text), public.vol_help(text, text, text),
  public.vol_role(text, uuid, text), public.vol_check_item(text, text, boolean), public.vol_feedback(text, jsonb),
  public.admin_state(text, text), public.admin_apply_squads(text, text, jsonb, int), public.admin_assign(text, text, jsonb),
  public.admin_update_squad(text, text, uuid, jsonb), public.admin_role(text, text, uuid, uuid),
  public.admin_resolve_help(text, text, uuid, text), public.admin_checkin_code(text, text[]),
  public.admin_checkin(text, text, uuid), public.admin_undo_checkin(text, text, uuid), public.admin_walkin(text, text, text, text),
  public.admin_update_drive(text, text, jsonb), public.public_report(text)
to anon;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
