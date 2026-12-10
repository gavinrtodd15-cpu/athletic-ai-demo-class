-- Programs a coach has already written. Claude reads them as the reference for
-- the coach's style, exercise picks and set/rep schemes when drafting new ones.
create table public.ai_reference_programs (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 1000),
  content text not null check (char_length(content) between 1 and 60000),
  source_filename text,
  created_at timestamptz not null default now()
);
create index ai_reference_programs_coach_id_idx on public.ai_reference_programs (coach_id);

alter table public.ai_reference_programs enable row level security;
create policy "Coaches manage their own rows" on public.ai_reference_programs for all to authenticated
  using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));

revoke all on public.ai_reference_programs from anon;
grant select, insert, update, delete on public.ai_reference_programs to authenticated;
