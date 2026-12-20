-- Mythoria : salles, sessions et permissions du maître de jeu
-- À exécuter dans Supabase > SQL Editor.
-- Le script est réexécutable.

-- S'assurer que la nouvelle fiche personnage est disponible, même si
-- la migration character-sheet.sql n'a pas encore été exécutée.
alter table public.characters
  add column if not exists last_name text not null default '',
  add column if not exists first_name text not null default '',
  add column if not exists level integer not null default 1,
  add column if not exists experience integer not null default 0,
  add column if not exists agility integer not null default 10,
  add column if not exists resistance integer not null default 10,
  add column if not exists charisma integer not null default 10,
  add column if not exists is_hidden boolean not null default false;

alter table public.role_catalog
  add column if not exists agility integer not null default 10,
  add column if not exists resistance integer not null default 10,
  add column if not exists charisma integer not null default 10;

update public.characters
set last_name = name
where last_name = '';

update public.characters
set resistance = defense,
    charisma = intelligence
where resistance = 10 and charisma = 10;

update public.role_catalog
set resistance = defense,
    charisma = intelligence
where resistance = 10 and charisma = 10;

create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  status text not null default 'open' check (status in ('open', 'running', 'finished')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create unique index if not exists game_rooms_one_active_per_campaign
  on public.game_rooms(campaign_id)
  where status in ('open', 'running');

create table if not exists public.game_room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (room_id, user_id),
  unique (room_id, character_id)
);

alter table public.characters enable row level security;
alter table public.inventory_items enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_room_players enable row level security;

-- Fonctions de permission en SECURITY DEFINER pour éviter les récursions RLS.
create or replace function public.mythoria_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $func$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$func$;

create or replace function public.mythoria_is_gm(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $func$
  select public.mythoria_is_admin()
    and exists (
      select 1 from public.game_rooms
      where campaign_id = p_campaign_id and status = 'running'
    );
$func$;

create or replace function public.mythoria_is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $func$
  select exists (
    select 1 from public.game_room_players
    where room_id = p_room_id and user_id = auth.uid()
  );
$func$;

create or replace function public.mythoria_can_view_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $func$
  select exists (
    select 1
    from public.characters c
    where c.id = p_character_id
      and (
        c.user_id = auth.uid()
        or public.mythoria_is_admin()
        or (
          not c.is_hidden
          and exists (
            select 1
            from public.game_room_players mine
            join public.game_room_players target on target.room_id = mine.room_id
            join public.game_rooms r on r.id = mine.room_id
            where mine.user_id = auth.uid()
              and target.character_id = c.id
              and r.campaign_id = c.campaign_id
              and r.status = 'running'
          )
        )
      )
  );
$func$;

-- Un joueur ne peut créer qu'une fiche à son nom.
-- Les valeurs de départ et les statistiques viennent toujours de la classe.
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
    select * into selected_role
    from public.role_catalog
    where id = new.role_id;
    if not found then
      raise exception 'Cette classe est introuvable.';
    end if;

    new.max_hp := selected_role.max_hp;
    new.hp := selected_role.max_hp;
    new.level := 1;
    new.experience := 0;
    new.strength := selected_role.strength;
    new.agility := selected_role.agility;
    new.dexterity := selected_role.dexterity;
    new.resistance := selected_role.resistance;
    new.charisma := selected_role.charisma;
    new.intelligence := selected_role.charisma;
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

drop trigger if exists mythoria_guard_character on public.characters;
create trigger mythoria_guard_character
before insert or update or delete on public.characters
for each row execute function public.mythoria_guard_character();

-- Les objets ne peuvent être ajoutés, retirés ou modifiés que par le MJ pendant une session.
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
  target_character_id := case when tg_op = 'DELETE' then old.character_id else new.character_id end;
  select campaign_id into target_campaign_id
  from public.characters where id = target_character_id;

  if tg_op = 'DELETE' and public.mythoria_is_admin() then
    return old;
  end if;

  if target_campaign_id is null or not public.mythoria_is_gm(target_campaign_id) then
    raise exception 'Seul le maître du jeu peut modifier un inventaire pendant une session.';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$func$;

drop trigger if exists mythoria_guard_inventory on public.inventory_items;
create trigger mythoria_guard_inventory
before insert or update or delete on public.inventory_items
for each row execute function public.mythoria_guard_inventory();

-- Salles : visibles par les membres connectés, créées et pilotées par les admins.
drop policy if exists "Mythoria authenticated can view rooms" on public.game_rooms;
create policy "Mythoria authenticated can view rooms"
on public.game_rooms for select to authenticated using (true);

drop policy if exists "Mythoria admins create rooms" on public.game_rooms;
create policy "Mythoria admins create rooms"
on public.game_rooms for insert to authenticated
with check (public.mythoria_is_admin() and created_by = auth.uid());

drop policy if exists "Mythoria admins update rooms" on public.game_rooms;
create policy "Mythoria admins update rooms"
on public.game_rooms for update to authenticated
using (public.mythoria_is_admin())
with check (public.mythoria_is_admin());

drop policy if exists "Mythoria admins delete rooms" on public.game_rooms;
create policy "Mythoria admins delete rooms"
on public.game_rooms for delete to authenticated
using (public.mythoria_is_admin());

-- Inscriptions : un joueur rejoint avec son propre personnage tant que la salle est ouverte.
drop policy if exists "Mythoria room members can view roster" on public.game_room_players;
create policy "Mythoria room members can view roster"
on public.game_room_players for select to authenticated
using (
  user_id = auth.uid()
  or public.mythoria_is_admin()
  or public.mythoria_is_room_member(room_id)
);

drop policy if exists "Mythoria players join open rooms" on public.game_room_players;
create policy "Mythoria players join open rooms"
on public.game_room_players for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.game_rooms r
    join public.characters c on c.id = character_id
    where r.id = room_id
      and r.status = 'open'
      and c.campaign_id = r.campaign_id
      and c.user_id = auth.uid()
  )
);

drop policy if exists "Mythoria admins manage room roster" on public.game_room_players;
create policy "Mythoria admins manage room roster"
on public.game_room_players for all to authenticated
using (public.mythoria_is_admin())
with check (public.mythoria_is_admin());

-- Visibilité des fiches : propriétaires, MJ et membres de la session (hors fiches cachées).
drop policy if exists "Mythoria session character visibility" on public.characters;
create policy "Mythoria session character visibility"
on public.characters for select to authenticated
using (
  user_id = auth.uid()
  or public.mythoria_is_admin()
  or (
    not is_hidden
    and exists (
      select 1
      from public.game_room_players mine
      join public.game_room_players target on target.room_id = mine.room_id
      join public.game_rooms r on r.id = mine.room_id
      where mine.user_id = auth.uid()
        and target.character_id = characters.id
        and r.campaign_id = characters.campaign_id
        and r.status = 'running'
    )
  )
);

drop policy if exists "Mythoria session character visibility restriction" on public.characters;
create policy "Mythoria session character visibility restriction"
on public.characters as restrictive for select to authenticated
using (
  user_id = auth.uid()
  or public.mythoria_is_admin()
  or (
    not is_hidden
    and exists (
      select 1
      from public.game_room_players mine
      join public.game_room_players target on target.room_id = mine.room_id
      join public.game_rooms r on r.id = mine.room_id
      where mine.user_id = auth.uid()
        and target.character_id = characters.id
        and r.campaign_id = characters.campaign_id
        and r.status = 'running'
    )
  )
);

drop policy if exists "Mythoria users create own characters" on public.characters;
create policy "Mythoria users create own characters"
on public.characters for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Mythoria GM updates campaign characters" on public.characters;
create policy "Mythoria GM updates campaign characters"
on public.characters for update to authenticated
using (public.mythoria_is_gm(campaign_id))
with check (public.mythoria_is_gm(campaign_id));

-- Lecture des inventaires suit exactement la visibilité de la fiche associée.
drop policy if exists "Mythoria visible character inventories" on public.inventory_items;
create policy "Mythoria visible character inventories"
on public.inventory_items for select to authenticated
using (public.mythoria_can_view_character(character_id));

drop policy if exists "Mythoria inventory visibility restriction" on public.inventory_items;
create policy "Mythoria inventory visibility restriction"
on public.inventory_items as restrictive for select to authenticated
using (public.mythoria_can_view_character(character_id));

drop policy if exists "Mythoria GM inserts inventory items" on public.inventory_items;
create policy "Mythoria GM inserts inventory items"
on public.inventory_items for insert to authenticated
with check (
  exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

drop policy if exists "Mythoria GM updates inventory items" on public.inventory_items;
create policy "Mythoria GM updates inventory items"
on public.inventory_items for update to authenticated
using (
  exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
)
with check (
  exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

drop policy if exists "Mythoria GM deletes inventory items" on public.inventory_items;
create policy "Mythoria GM deletes inventory items"
on public.inventory_items for delete to authenticated
using (
  exists (
    select 1 from public.characters c
    where c.id = character_id and public.mythoria_is_gm(c.campaign_id)
  )
);

-- Publier les nouvelles tables en temps réel (à activer également depuis le tableau Supabase si nécessaire).
