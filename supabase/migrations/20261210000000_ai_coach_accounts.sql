-- Athletic AI: each coach's clients, workouts, programs, check-ins and sent messages.
-- Tables are prefixed ai_ so they sit beside an older, unused schema in this
-- project (trainers, clients, programs, ...) without touching it.
-- Every row belongs to one coach (coach_id = the signed-in user), and
-- row-level security makes sure a coach can only ever see their own rows.

create table public.ai_clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null default '',
  goal text not null default '',
  experience text not null default 'Beginner' check (experience in ('Beginner', 'Intermediate', 'Advanced')),
  equipment text[] not null default '{}',
  sessions_per_week int not null default 3 check (sessions_per_week between 1 and 7),
  training_days int[] not null default '{}',
  monthly_price numeric(10, 2) not null default 0 check (monthly_price >= 0),
  joined_date date not null default current_date,
  track_from date not null default current_date,
  last_reply_date date,
  rebooked_on date,
  created_at timestamptz not null default now()
);
create index ai_clients_coach_id_idx on public.ai_clients (coach_id);

-- Only completed workouts are stored; missed sessions are worked out from the schedule.
create table public.ai_workouts (
  client_id uuid not null references public.ai_clients (id) on delete cascade,
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (client_id, date)
);
create index ai_workouts_coach_id_idx on public.ai_workouts (coach_id);

create table public.ai_programs (
  client_id uuid primary key references public.ai_clients (id) on delete cascade,
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index ai_programs_coach_id_idx on public.ai_programs (coach_id);

create table public.ai_checkins (
  client_id uuid primary key references public.ai_clients (id) on delete cascade,
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index ai_checkins_coach_id_idx on public.ai_checkins (coach_id);

create table public.ai_messages (
  id text primary key,
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid references public.ai_clients (id) on delete set null,
  sent_at timestamptz not null default now(),
  data jsonb not null
);
create index ai_messages_coach_id_idx on public.ai_messages (coach_id);
create index ai_messages_client_id_idx on public.ai_messages (client_id);

-- Row-level security: a coach reads and writes only their own rows.
do $$
declare t text;
begin
  foreach t in array array['ai_clients', 'ai_workouts', 'ai_programs', 'ai_checkins', 'ai_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Coaches manage their own rows" on public.%1$I for all to authenticated
         using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()))',
      t
    );
  end loop;
end $$;

-- A coach can only attach workouts, programs, check-ins and messages to their own clients.
create or replace function public.ai_owns_client(cid uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select cid is null or exists (
    select 1 from public.ai_clients c where c.id = cid and c.coach_id = (select auth.uid())
  );
$$;

create policy "Workouts only for own clients" on public.ai_workouts as restrictive for all to authenticated
  using (true) with check (public.ai_owns_client(client_id));
create policy "Programs only for own clients" on public.ai_programs as restrictive for all to authenticated
  using (true) with check (public.ai_owns_client(client_id));
create policy "Check-ins only for own clients" on public.ai_checkins as restrictive for all to authenticated
  using (true) with check (public.ai_owns_client(client_id));
create policy "Messages only for own clients" on public.ai_messages as restrictive for all to authenticated
  using (true) with check (public.ai_owns_client(client_id));

-- Signed-in coaches use these tables through the API; signed-out visitors get nothing.
grant select, insert, update, delete on public.ai_clients, public.ai_workouts, public.ai_programs,
  public.ai_checkins, public.ai_messages to authenticated;
revoke all on public.ai_clients, public.ai_workouts, public.ai_programs, public.ai_checkins, public.ai_messages from anon;
