-- Évolution photo : une série de photos des cheveux par mois.
-- À exécuter une fois dans l'éditeur SQL Supabase sur une base existante, AVANT d'utiliser la nouvelle version de l'app.

-- 1. Séries mensuelles (chemins des fichiers dans le bucket « hair-photos »)
create table if not exists public.hair_photo_sets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  month date not null check (extract(day from month) = 1), -- 1er jour du mois suivi
  taken_on date not null,
  right_side_path text,
  left_side_path text,
  right_temple_path text,
  left_temple_path text,
  back_path text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, month)
);

alter table public.hair_photo_sets enable row level security;

drop policy if exists "Séries photos : accès personnel" on public.hair_photo_sets;
create policy "Séries photos : accès personnel"
  on public.hair_photo_sets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Bucket privé : un dossier par utilisateur (<user_id>/<mois>/<fichier>)
insert into storage.buckets (id, name, public)
  values ('hair-photos', 'hair-photos', false)
  on conflict (id) do nothing;

drop policy if exists "Photos cheveux : lecture" on storage.objects;
create policy "Photos cheveux : lecture"
  on storage.objects for select
  using (bucket_id = 'hair-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Photos cheveux : ajout" on storage.objects;
create policy "Photos cheveux : ajout"
  on storage.objects for insert
  with check (bucket_id = 'hair-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Photos cheveux : suppression" on storage.objects;
create policy "Photos cheveux : suppression"
  on storage.objects for delete
  using (bucket_id = 'hair-photos' and auth.uid()::text = (storage.foldername(name))[1]);
