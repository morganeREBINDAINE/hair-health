-- Notes par carte du journal (état mental, cheveux) : à exécuter une fois dans l'éditeur SQL Supabase sur une base existante.
alter table public.daily_logs
  add column if not exists mental_note text default '',
  add column if not exists hair_note text default '';
