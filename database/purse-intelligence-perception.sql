-- Mythoria : ajout de la bourse et des statistiques Intelligence / Perception
-- À exécuter une fois dans Supabase > SQL Editor, après session-system.sql.

alter table public.characters
  add column if not exists gold integer not null default 0,
  add column if not exists perception integer not null default 10;

alter table public.role_catalog
  add column if not exists perception integer not null default 10;

-- Intelligence existait déjà dans le schéma historique et devient indépendante du Charisme.
create or replace function public.mythoria_guard_character()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
declare
  selected_role public.role_catalog%rowtype;
begin
  if tg_op = 'DELETE' then
    if public.mythoria_is_admin() or public.mythoria_is_gm(old.campaign_id) then
      return old;
    end if;
    raise exception 'Seul le maître du jeu peut supprimer un personnage pendant une session.';
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Tu ne peux créer un personnage que pour ton propre compte.';
    end if;
    if new.role_id is null then
      raise exception 'Une classe doit être sélectionnée.';
    end if;
    select * into selected_role from public.role_catalog where id = new.role_id;
    if not found then
      raise exception 'Cette classe est introuvable.';
    end if;

    new.max_hp := selected_role.max_hp;
    new.hp := selected_role.max_hp;
    new.level := 1;
    new.experience := 0;
    new.gold := 0;
    new.strength := selected_role.strength;
    new.agility := selected_role.agility;
    new.dexterity := selected_role.dexterity;
    new.resistance := selected_role.resistance;
    new.intelligence := selected_role.intelligence;
    new.perception := selected_role.perception;
    new.charisma := selected_role.charisma;
    new.defense := selected_role.resistance;
    new.is_hidden := false;
    return new;
  end if;

  if public.mythoria_is_gm(old.campaign_id) then
    if new.campaign_id is distinct from old.campaign_id
       or new.user_id is distinct from old.user_id then
      raise exception 'Le maître du jeu ne peut pas déplacer un personnage entre campagnes ou joueurs.';
    end if;
    return new;
  end if;

  raise exception 'Seul le maître du jeu peut modifier les données de jeu pendant une session.';
end;
$func$;
