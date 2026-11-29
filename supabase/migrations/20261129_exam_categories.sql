-- Examens : catégories (échographie, radio, scanner, IRM…) et examens types reliant les passages successifs.
-- À exécuter une fois dans l'éditeur SQL Supabase sur une base existante.

-- 1. Catégories d'examens, propres à chaque utilisateur
create table if not exists public.exam_categories (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  name text not null check (length(trim(name)) > 0),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

create unique index if not exists exam_categories_user_name_key
  on public.exam_categories (user_id, lower(trim(name)));

alter table public.exam_categories enable row level security;

drop policy if exists "Gestion des catégories d'examens" on public.exam_categories;
create policy "Gestion des catégories d'examens"
  on public.exam_categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Examens types (ex. « Échographie thyroïdienne ») : tous les passages d'un même examen y sont rattachés
create table if not exists public.exam_definitions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  category_id uuid references public.exam_categories on delete cascade not null,
  name text not null check (length(trim(name)) > 0),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

create unique index if not exists exam_definitions_user_category_name_key
  on public.exam_definitions (user_id, category_id, lower(trim(name)));

alter table public.exam_definitions enable row level security;

drop policy if exists "Gestion des examens types" on public.exam_definitions;
create policy "Gestion des examens types"
  on public.exam_definitions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Chaque examen passé pointe vers son examen type ; l'ancien type fixe (radio / échographie) devient facultatif
alter table public.medical_exams
  add column if not exists definition_id uuid references public.exam_definitions on delete set null;
alter table public.medical_exams drop constraint if exists medical_exams_type_check;
alter table public.medical_exams alter column type drop not null;

-- 4. Catégories par défaut pour les utilisateurs existants
insert into public.exam_categories (user_id, name)
  select u.id, c.name
  from auth.users u
  cross join (values ('Échographie'), ('Radio'), ('Scanner'), ('IRM')) as c(name)
  on conflict do nothing;

-- 5. Reprise des examens existants : un examen type par (catégorie, titre), sans distinction de casse
insert into public.exam_definitions (user_id, category_id, name)
  select e.user_id, c.id, min(trim(e.title))
  from public.medical_exams e
  join public.exam_categories c
    on c.user_id = e.user_id
   and c.name = case e.type when 'radio' then 'Radio' else 'Échographie' end
  where e.definition_id is null and length(trim(e.title)) > 0
  group by e.user_id, c.id, lower(trim(e.title))
  on conflict do nothing;

update public.medical_exams e
  set definition_id = d.id
  from public.exam_definitions d
  join public.exam_categories c on c.id = d.category_id
  where e.definition_id is null
    and d.user_id = e.user_id
    and lower(trim(d.name)) = lower(trim(e.title))
    and c.name = case e.type when 'radio' then 'Radio' else 'Échographie' end;

-- 6. Catégories par défaut des nouveaux utilisateurs
create or replace function public.seed_exam_categories()
returns trigger as $$
begin
  insert into public.exam_categories (user_id, name)
    values (new.id, 'Échographie'), (new.id, 'Radio'), (new.id, 'Scanner'), (new.id, 'IRM')
    on conflict do nothing;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_auth_user_created_exam_categories on auth.users;
create trigger on_auth_user_created_exam_categories
  after insert on auth.users
  for each row execute procedure public.seed_exam_categories();
