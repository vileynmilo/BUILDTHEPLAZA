-- Build the Plaza: table for the shared gallery.
-- Paste this into Supabase → SQL Editor → New query → Run.

create table if not exists public.pavilions (
  id         text primary key,                                   -- design id (created in the browser)
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  -- small safety limits: max ~20 kB per design and max 10 blocks
  constraint id_short    check (char_length(id) between 8 and 64),
  constraint data_small  check (pg_column_size(data) < 20000),
  constraint max_blocks  check (jsonb_typeof(data->'blokken') = 'array' and jsonb_array_length(data->'blokken') between 1 and 10)
);
create index if not exists pavilions_user on public.pavilions(user_id);

alter table public.pavilions enable row level security;

-- everyone may view all pavilions
create policy "everyone can read" on public.pavilions
  for select to anon, authenticated using (true);

-- each (anonymous) visitor may only add, update or delete their own designs
create policy "insert own design" on public.pavilions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "update own design" on public.pavilions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own design" on public.pavilions
  for delete to authenticated using (auth.uid() = user_id);

-- Useful later: which blocks are chosen most often?
-- select b->>'id' as block, count(*) as chosen, sum((b->>'s')::int) as super_likes
--   from public.pavilions, jsonb_array_elements(data->'blokken') b
--  group by 1 order by 2 desc;


-- Build the Plaza: likes for pavilions in the gallery.
-- Paste this into Supabase → SQL Editor → New query → Run (once).
-- One like per visitor per pavilion; everyone can see the counts.

create table if not exists public.pavilion_likes (
  pavilion_id text not null,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (pavilion_id, user_id),
  constraint pavilion_id_short check (char_length(pavilion_id) between 1 and 64)
);
create index if not exists pavilion_likes_pavilion on public.pavilion_likes(pavilion_id);

alter table public.pavilion_likes enable row level security;

-- everyone may see the likes (to count them)
create policy "everyone can read likes" on public.pavilion_likes
  for select to anon, authenticated using (true);

-- each (anonymous) visitor may only add or remove their own like
create policy "like as yourself" on public.pavilion_likes
  for insert to authenticated with check (auth.uid() = user_id);
create policy "remove your own like" on public.pavilion_likes
  for delete to authenticated using (auth.uid() = user_id);
