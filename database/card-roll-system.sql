-- Mythoria : jets de caractéristiques avec 20 cartes
-- À exécuter dans Supabase > SQL Editor après database/session-system.sql.
-- Le tirage et la révélation sont contrôlés par des fonctions SQL sécurisées.

create table if not exists public.game_rolls (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  target_character_id uuid not null references public.characters(id) on delete cascade,
  target_user_id uuid not null references auth.users(id),
  stat_key text not null check (stat_key in ('strength', 'agility', 'dexterity', 'resistance', 'charisma')),
  stat_label text not null,
  stat_value integer not null,
  modifier integer not null default 0,
  threshold integer not null,
  status text not null default 'pending' check (status in ('pending', 'resolved', 'cancelled')),
  selected_card_index integer,
  result_number integer,
  outcome text check (outcome in ('critical_success', 'success', 'failure', 'critical_failure')),
  created_at timestamptz not null default now(),
  drawn_at timestamptz,
  constraint game_rolls_card_index_check check (selected_card_index is null or selected_card_index between 1 and 20),
  constraint game_rolls_result_number_check check (result_number is null or result_number between 1 and 20)
);

create index if not exists game_rolls_room_created_idx
  on public.game_rolls(room_id, created_at desc);

create unique index if not exists game_rolls_one_pending_per_room
  on public.game_rolls(room_id)
  where status = 'pending';

create table if not exists public.game_roll_cards (
  roll_id uuid not null references public.game_rolls(id) on delete cascade,
  card_index integer not null check (card_index between 1 and 20),
  card_number integer not null check (card_number between 1 and 20),
  revealed_at timestamptz,
  primary key (roll_id, card_index),
  unique (roll_id, card_number)
);

alter table public.game_rolls enable row level security;
alter table public.game_roll_cards enable row level security;

drop policy if exists "Mythoria room members view rolls" on public.game_rolls;
create policy "Mythoria room members view rolls"
on public.game_rolls for select to authenticated
using (public.mythoria_is_admin() or public.mythoria_is_room_member(room_id));

-- Les valeurs des cartes ne sont lisibles qu'après leur révélation.
drop policy if exists "Mythoria members view revealed cards" on public.game_roll_cards;
create policy "Mythoria members view revealed cards"
on public.game_roll_cards for select to authenticated
using (
  revealed_at is not null
  and exists (
    select 1 from public.game_rolls r
    where r.id = roll_id
      and (public.mythoria_is_admin() or public.mythoria_is_room_member(r.room_id))
  )
);

create or replace function public.mythoria_create_card_roll(
  p_room_id uuid,
  p_character_id uuid,
  p_stat_key text,
  p_modifier integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_roll_id uuid;
  v_target_user_id uuid;
  v_stat_value integer;
  v_stat_label text;
begin
  if not public.mythoria_is_admin() then
    raise exception 'Seul le maître du jeu peut préparer un jet.';
  end if;

  if not exists (
    select 1 from public.game_rooms
    where id = p_room_id and status = 'running'
  ) then
    raise exception 'La salle doit être en cours pour préparer un jet.';
  end if;

  if p_stat_key not in ('strength', 'agility', 'dexterity', 'resistance', 'charisma') then
    raise exception 'Statistique invalide.';
  end if;

  select
    c.user_id,
    case p_stat_key
      when 'strength' then c.strength
      when 'agility' then c.agility
      when 'dexterity' then c.dexterity
      when 'resistance' then c.resistance
      when 'charisma' then c.charisma
    end,
    case p_stat_key
      when 'strength' then 'Force'
      when 'agility' then 'Agilité'
      when 'dexterity' then 'Dextérité'
      when 'resistance' then 'Résistance'
      when 'charisma' then 'Charisme'
    end
  into v_target_user_id, v_stat_value, v_stat_label
  from public.characters c
  join public.game_room_players rp
    on rp.character_id = c.id and rp.room_id = p_room_id
  where c.id = p_character_id;

  if not found then
    raise exception 'Ce personnage ne participe pas à cette salle.';
  end if;

  -- Un nouveau jet remplace un éventuel jet encore en attente.
  update public.game_rolls
  set status = 'cancelled'
  where room_id = p_room_id and status = 'pending';

  insert into public.game_rolls (
    room_id, created_by, target_character_id, target_user_id,
    stat_key, stat_label, stat_value, modifier, threshold
  )
  values (
    p_room_id, auth.uid(), p_character_id, v_target_user_id,
    p_stat_key, v_stat_label, v_stat_value, coalesce(p_modifier, 0),
    v_stat_value + coalesce(p_modifier, 0)
  )
  returning id into v_roll_id;

  -- Les 20 valeurs sont mélangées côté serveur. Le client ne peut pas
  -- lire les valeurs des cartes tant que la carte choisie n'est pas révélée.
  insert into public.game_roll_cards (roll_id, card_index, card_number)
  select
    v_roll_id,
    row_number() over (order by gen_random_uuid())::integer,
    n
  from generate_series(1, 20) as numbers(n);

  return v_roll_id;
end;
$func$;

create or replace function public.mythoria_draw_card(
  p_roll_id uuid,
  p_card_index integer
)
returns public.game_rolls
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_roll public.game_rolls%rowtype;
  v_number integer;
  v_outcome text;
begin
  if p_card_index < 1 or p_card_index > 20 then
    raise exception 'Carte invalide.';
  end if;

  select * into v_roll
  from public.game_rolls
  where id = p_roll_id
  for update;

  if not found then
    raise exception 'Ce jet est introuvable.';
  end if;

  if v_roll.status <> 'pending' then
    raise exception 'Ce jet a déjà été joué.';
  end if;

  if not exists (
    select 1 from public.game_rooms
    where id = v_roll.room_id and status = 'running'
  ) then
    raise exception 'La session n’est plus en cours.';
  end if;

  if v_roll.target_user_id <> auth.uid() then
    raise exception 'Seul le joueur désigné peut choisir une carte.';
  end if;

  select card_number into v_number
  from public.game_roll_cards
  where roll_id = p_roll_id
    and card_index = p_card_index
    and revealed_at is null
  for update;

  if not found then
    raise exception 'Cette carte a déjà été révélée.';
  end if;

  v_outcome := case
    when v_number = 1 then 'critical_success'
    when v_number = 20 then 'critical_failure'
    when v_number <= v_roll.threshold then 'success'
    else 'failure'
  end;

  update public.game_roll_cards
  set revealed_at = now()
  where roll_id = p_roll_id and card_index = p_card_index;

  update public.game_rolls
  set status = 'resolved',
      selected_card_index = p_card_index,
      result_number = v_number,
      outcome = v_outcome,
      drawn_at = now()
  where id = p_roll_id
  returning * into v_roll;

  return v_roll;
end;
$func$;

revoke all on function public.mythoria_create_card_roll(uuid, uuid, text, integer) from public;
revoke all on function public.mythoria_draw_card(uuid, integer) from public;
grant execute on function public.mythoria_create_card_roll(uuid, uuid, text, integer) to authenticated;
grant execute on function public.mythoria_draw_card(uuid, integer) to authenticated;
