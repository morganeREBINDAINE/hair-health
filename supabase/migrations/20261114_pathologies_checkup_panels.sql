-- Analyses : pathologies (onglet Traitements) et bilans types (onglet Bilans).
-- À exécuter une fois dans l'éditeur SQL Supabase sur une base existante.
-- Les molécules sont référencées par leur code (comme planned_checkups.marker_codes),
-- les examens par leur libellé. Cause, traitement et infos : une entrée par champ saisi.

-- 1. Pathologies : cause, traitement et analyses associées
create table if not exists public.pathologies (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null check (length(trim(title)) > 0),
  cause text[] not null default '{}',
  treatment text[] not null default '{}',
  marker_codes text[] not null default '{}',
  exam_labels text[] not null default '{}',
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

alter table public.pathologies enable row level security;

drop policy if exists "Gestion des pathologies" on public.pathologies;
create policy "Gestion des pathologies"
  on public.pathologies for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Bilans types (ex. bilan hormonal) : infos et analyses à réaliser
create table if not exists public.checkup_panels (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null check (length(trim(title)) > 0),
  info text[] not null default '{}',
  marker_codes text[] not null default '{}',
  exam_labels text[] not null default '{}',
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

alter table public.checkup_panels enable row level security;

drop policy if exists "Gestion des bilans" on public.checkup_panels;
create policy "Gestion des bilans"
  on public.checkup_panels for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
