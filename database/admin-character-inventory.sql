-- Mythoria : autoriser l’administration à gérer les fiches et inventaires hors session.
-- À exécuter dans Supabase > SQL Editor après les scripts session-system.sql
-- et purse-intelligence-perception.sql.

-- Les administrateurs peuvent modifier les fiches depuis le menu Administration.
-- Les autres utilisateurs restent limités aux règles de session existantes.
drop policy if exists "Mythoria GM updates campaign characters" on public.characters;
create policy "Mythoria admins and GM update campaign characters"
on public.characters for update to authenticated
using (
  public.mythoria_is_admin()
  or public.mythoria_is_gm(campaign_id)
)
with check (
  public.mythoria_is_admin()
  or public.mythoria_is_gm(campaign_id)
);

-- Préserver l'initialisation des personnages depuis le catalogue d'archétypes.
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
      raise exception 'Un archétype doit être sélectionné.';
    end if;
    select * into selected_role from public.role_catalog where id = new.role_id;
    if not found then
      raise exception 'Cet archétype est introuvable.';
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

  if public.mythoria_is_admin() or public.mythoria_is_gm(old.campaign_id) then
    if new.campaign_id is distinct from old.campaign_id
       or new.user_id is distinct from old.user_id then
      raise exception 'Un personnage ne peut pas être déplacé entre campagnes ou joueurs.';
    end if;
    return new;
  end if;

  raise exception 'Seul le maître du jeu ou un administrateur peut modifier ce personnage.';
end;
$func$;

-- Les administrateurs peuvent ajouter, modifier et retirer des objets depuis Administration.
drop policy if exists "Mythoria GM inserts inventory items" on public.inventory_items;
create policy "Mythoria admins and GM insert inventory items"
on public.inventory_items for insert to authenticated
with check (
  public.mythoria_is_admin()
  or exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

drop policy if exists "Mythoria GM updates inventory items" on public.inventory_items;
create policy "Mythoria admins and GM update inventory items"
on public.inventory_items for update to authenticated
using (
  public.mythoria_is_admin()
  or exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
)
with check (
  public.mythoria_is_admin()
  or exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

drop policy if exists "Mythoria GM deletes inventory items" on public.inventory_items;
create policy "Mythoria admins and GM delete inventory items"
on public.inventory_items for delete to authenticated
using (
  public.mythoria_is_admin()
  or exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

create or replace function public.mythoria_guard_inventory()
returns trigger
language plpgsql
security definer
set search_path = public
as $func$
declare
  target_character_id uuid;
  target_campaign_id uuid;
begin
  if public.mythoria_is_admin() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  target_character_id := case when tg_op = 'DELETE' then old.character_id else new.character_id end;
  select campaign_id into target_campaign_id
  from public.characters where id = target_character_id;

  if target_campaign_id is null or not public.mythoria_is_gm(target_campaign_id) then
    raise exception 'Seul le maître du jeu peut modifier un inventaire pendant une session.';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$func$;
