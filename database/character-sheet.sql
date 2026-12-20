-- Mythoria : évolution des fiches personnages et des classes
-- À exécuter dans Supabase > SQL Editor avant d'utiliser les nouvelles fiches.

-- Champs d'identité et de progression des personnages.
alter table public.characters
  add column if not exists last_name text not null default '',
  add column if not exists first_name text not null default '',
  add column if not exists level integer not null default 1,
  add column if not exists experience integer not null default 0,
  add column if not exists agility integer not null default 10,
  add column if not exists resistance integer not null default 10,
  add column if not exists charisma integer not null default 10;

-- Les anciennes fiches gardent leur nom complet dans le champ Nom et
-- récupèrent leurs anciennes valeurs de défense et d'intelligence.
update public.characters
set last_name = case when last_name = '' then name else last_name end,
    resistance = defense,
    charisma = intelligence
where last_name = '' or resistance = 10 or charisma = 10;

-- Nouvelles statistiques attribuées aux classes.
alter table public.role_catalog
  add column if not exists agility integer not null default 10,
  add column if not exists resistance integer not null default 10,
  add column if not exists charisma integer not null default 10;

-- Conversion des anciennes statistiques des classes.
update public.role_catalog
set resistance = defense,
    charisma = intelligence
where resistance = 10 or charisma = 10;

-- Les anciennes colonnes intelligence et defense restent présentes pour
-- assurer la compatibilité avec les données et anciennes versions du site.
