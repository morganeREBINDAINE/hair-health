-- Démangeaisons lors du lavage des cheveux : à exécuter une fois dans l'éditeur SQL Supabase sur une base existante.
alter table public.daily_logs
  add column if not exists itch_done boolean default false,
  add column if not exists itch_moments text[] default '{}', -- 'avant', 'pendant', 'apres'
  add column if not exists itch_after_delay text check (itch_after_delay in ('moins_1h', 'plus_1h')); -- renseigné si 'apres'
