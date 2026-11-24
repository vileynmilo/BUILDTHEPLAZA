-- Bouw het plein: tabel voor de gedeelde galerij.
-- Plak dit in Supabase → SQL Editor → New query → Run.

create table if not exists public.paviljoenen (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  -- kleine veiligheidsgrenzen: max. ~20 kB per ontwerp en max. 10 blokken
  constraint data_klein  check (pg_column_size(data) < 20000),
  constraint max_blokken check (jsonb_typeof(data->'blokken') = 'array' and jsonb_array_length(data->'blokken') between 1 and 10)
);

alter table public.paviljoenen enable row level security;

-- iedereen mag alle paviljoenen bekijken
create policy "iedereen mag lezen" on public.paviljoenen
  for select to anon, authenticated using (true);

-- elke (anonieme) bezoeker mag enkel zijn eigen ontwerp toevoegen, aanpassen of verwijderen
create policy "eigen ontwerp toevoegen" on public.paviljoenen
  for insert to authenticated with check (auth.uid() = user_id);
create policy "eigen ontwerp aanpassen" on public.paviljoenen
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "eigen ontwerp verwijderen" on public.paviljoenen
  for delete to authenticated using (auth.uid() = user_id);

-- Handig later: welke blokken worden het meest gekozen?
-- select b->>'id' as blok, count(*) as gekozen, sum((b->>'s')::int) as superlikes
--   from public.paviljoenen, jsonb_array_elements(data->'blokken') b
--  group by 1 order by 2 desc;
