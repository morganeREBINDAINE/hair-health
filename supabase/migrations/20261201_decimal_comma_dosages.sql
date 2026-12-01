-- Dosages : virgule comme seul séparateur décimal (« 1.5 mg » → « 1,5 mg »).
-- À exécuter une fois dans l'éditeur SQL Supabase sur une base existante.
--
-- Seuls les champs texte sont concernés. Les colonnes `numeric` (valeurs de prise de sang,
-- cibles min./max., heures de sommeil) n'ont rien à corriger : Postgres les stocke sans
-- format et les affiche toujours avec un point ; l'application les affiche avec une virgule.
--
-- Seul un point placé entre deux chiffres est remplacé ; les autres points sont conservés.

-- 0. Aperçu (facultatif) : lignes qui seront modifiées
-- select 'medication_definitions' as source, id::text, default_dosage as dosage from public.medication_definitions where default_dosage ~ '\d\.\d'
-- union all select 'daily_medications', id::text, dosage from public.daily_medications where dosage ~ '\d\.\d'
-- union all select 'treatment_plans', id::text, dosage from public.treatment_plans where dosage ~ '\d\.\d';

begin;

-- 1. Dosage habituel des compléments / médicaments
update public.medication_definitions
  set default_dosage = regexp_replace(default_dosage, '(\d)\.(\d)', '\1,\2', 'g')
  where default_dosage ~ '\d\.\d';

-- 2. Dosages saisis dans les journaux quotidiens
update public.daily_medications
  set dosage = regexp_replace(dosage, '(\d)\.(\d)', '\1,\2', 'g')
  where dosage ~ '\d\.\d';

-- 3. Dosage des plans de traitement
update public.treatment_plans
  set dosage = regexp_replace(dosage, '(\d)\.(\d)', '\1,\2', 'g')
  where dosage ~ '\d\.\d';

commit;
