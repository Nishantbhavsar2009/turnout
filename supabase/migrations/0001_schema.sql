-- Turnout schema. Every table: RLS on, no policies. Access only via SECURITY DEFINER RPCs (0002).

create table public.drives (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 90),
  org_name text not null check (char_length(org_name) between 2 and 80),
  mission text not null default '' check (char_length(mission) <= 280),
  description text not null default '' check (char_length(description) <= 1000),
  location text not null default '' check (char_length(location) <= 160),
  starts_at timestamptz not null,
  ends_at timestamptz,
  areas text[] not null default '{}',
  squad_size int not null default 5 check (squad_size between 3 and 8),
  checklist text[] not null default array['Gloves','Water bottle','Cap or hat','Closed shoes'],
  metrics jsonb not null default '[]',
  metric_values jsonb not null default '{}',
  baseline jsonb,
  report_published boolean not null default false,
  squads_seed int not null default 1,
  is_demo boolean not null default false,
  expires_at timestamptz,
  admin_token_hash text not null unique,
  created_at timestamptz not null default now()
);

create table public.squads (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.drives(id) on delete cascade,
  name text not null,
  mission text not null default '',
  meeting_point text not null default '',
  coordinator_id uuid,
  conflicts jsonb not null default '[]',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.squads(drive_id);

create table public.volunteers (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.drives(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  contact text not null default '' check (char_length(contact) <= 120),
  area text not null default '',
  availability text not null default 'full' check (availability in ('full','first_half','second_half')),
  experience text not null default 'first_time' check (experience in ('first_time','been_before','led_before')),
  skills text[] not null default '{}',
  offers_ride boolean not null default false,
  needs text[] not null default '{}',
  needs_note text not null default '' check (char_length(needs_note) <= 280),
  share_contact boolean not null default false,
  group_code text not null,
  status text not null default 'registered' check (status in ('registered','confirmed','needs_help','cancelled')),
  cancel_reason text not null default '' check (char_length(cancel_reason) <= 280),
  squad_id uuid references public.squads(id) on delete set null,
  reasons jsonb not null default '[]',
  squad_note text not null default '',
  checked_items text[] not null default '{}',
  token_hash text not null unique,
  checkin_code text not null unique,
  is_walkin boolean not null default false,
  is_simulated boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.volunteers(drive_id);
create index on public.volunteers(squad_id);

alter table public.squads add constraint squads_coordinator_fk
  foreign key (coordinator_id) references public.volunteers(id) on delete set null;

create table public.squad_roles (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  role_key text not null check (role_key in ('coordinator','supplies','first_aid','photos')),
  volunteer_id uuid references public.volunteers(id) on delete set null,
  state text not null default 'open' check (state in ('open','suggested','accepted')),
  unique (squad_id, role_key)
);

create table public.help_requests (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.drives(id) on delete cascade,
  volunteer_id uuid not null references public.volunteers(id) on delete cascade,
  kind text not null check (kind in ('ride','supplies','timing','other')),
  note text not null default '' check (char_length(note) <= 400),
  status text not null default 'open' check (status in ('open','resolved')),
  reply text not null default '' check (char_length(reply) <= 400),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index on public.help_requests(drive_id);

create table public.checkins (
  volunteer_id uuid primary key references public.volunteers(id) on delete cascade,
  drive_id uuid not null references public.drives(id) on delete cascade,
  at timestamptz not null default now(),
  method text not null default 'qr' check (method in ('qr','manual','walkin'))
);
create index on public.checkins(drive_id);

create table public.feedback (
  volunteer_id uuid primary key references public.volunteers(id) on delete cascade,
  drive_id uuid not null references public.drives(id) on delete cascade,
  team_score int not null check (team_score between 1 and 5),
  come_again text not null check (come_again in ('yes','maybe','no')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create table public.activity (
  id bigserial primary key,
  drive_id uuid not null references public.drives(id) on delete cascade,
  kind text not null,
  text text not null,
  at timestamptz not null default now()
);
create index on public.activity(drive_id, at desc);

alter table public.drives enable row level security;
alter table public.squads enable row level security;
alter table public.volunteers enable row level security;
alter table public.squad_roles enable row level security;
alter table public.help_requests enable row level security;
alter table public.checkins enable row level security;
alter table public.feedback enable row level security;
alter table public.activity enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
