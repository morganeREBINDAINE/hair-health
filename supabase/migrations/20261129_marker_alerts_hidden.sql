-- Molécules : alertes de prélèvement et masquage.
-- À exécuter une fois dans l'éditeur SQL Supabase sur une base existante.

-- 1. Alertes affichées quand on planifie un bilan (ex. « À jeun », « À distance de la biotine »)
alter table public.lab_marker_definitions
  add column if not exists alerts text[] not null default '{}';

-- 2. Masquage dans l'onglet Molécules (jusqu'ici conservé seulement en cache local)
alter table public.lab_marker_definitions
  add column if not exists hidden boolean not null default false;
