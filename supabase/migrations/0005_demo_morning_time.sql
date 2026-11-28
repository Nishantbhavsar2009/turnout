-- Demo drive starts at 7:30 am IST, two days from today (was computed in UTC).
create or replace function public.demo_create()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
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
    'Sursagar Lake, Vadodara', ((date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '2 days' + interval '7 hours 30 minutes') at time zone 'Asia/Kolkata'),
    ((date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '2 days' + interval '9 hours 30 minutes') at time zone 'Asia/Kolkata'),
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
end $function$;
