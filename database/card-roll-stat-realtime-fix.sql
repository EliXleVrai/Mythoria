-- Correctif des jets Intelligence / Perception.
-- À exécuter dans Supabase SQL Editor après card-roll-advanced.sql.
-- Le paramètre de statistique est normalisé avant validation pour éviter les rejets
-- dus à une différence de casse ou à des espaces.

alter table public.game_rolls
  drop constraint if exists game_rolls_stat_key_check;

alter table public.game_rolls
  add constraint game_rolls_stat_key_check
  check (stat_key in (
    'strength',
    'agility',
    'dexterity',
    'resistance',
    'intelligence',
    'perception',
    'charisma'
  ));

create or replace function public.mythoria_create_card_roll(
  p_room_id uuid,
  p_character_id uuid,
  p_stat_key text,
  p_modifier integer default 0,
  p_roll_type text default '20'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_roll_id uuid;
  v_target_user_id uuid;
  v_stat_key text := lower(trim(coalesce(p_stat_key, '')));
  v_stat_value integer;
  v_stat_label text;
  v_threshold integer;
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

  if coalesce(p_roll_type, '') not in ('8', '20', '50') then
    raise exception 'Version de jet invalide.';
  end if;

  if p_roll_type <> '8' and v_stat_key not in (
    'strength', 'agility', 'dexterity', 'resistance',
    'intelligence', 'perception', 'charisma'
  ) then
    raise exception 'Statistique invalide : %', coalesce(p_stat_key, 'vide');
  end if;

  if p_roll_type <> '8' and p_character_id is null then
    raise exception 'Choisis le joueur qui doit lancer les cartes.';
  end if;

  if p_character_id is not null then
    select
      c.user_id,
      case v_stat_key
        when 'strength' then c.strength
        when 'agility' then c.agility
        when 'dexterity' then c.dexterity
        when 'resistance' then c.resistance
        when 'intelligence' then c.intelligence
        when 'perception' then c.perception
        when 'charisma' then c.charisma
        else 0
      end,
      case v_stat_key
        when 'strength' then 'Force'
        when 'agility' then 'Agilité'
        when 'dexterity' then 'Dextérité'
        when 'resistance' then 'Résistance'
        when 'intelligence' then 'Intelligence'
        when 'perception' then 'Perception'
        when 'charisma' then 'Charisme'
        else 'Grande décision'
      end
    into v_target_user_id, v_stat_value, v_stat_label
    from public.characters c
    join public.game_room_players rp
      on rp.character_id = c.id and rp.room_id = p_room_id
    where c.id = p_character_id;

    if not found then
      raise exception 'Ce personnage ne participe pas à cette salle.';
    end if;
  else
    v_stat_value := 0;
    v_stat_label := 'Grande décision';
  end if;

  v_threshold := case
    when p_roll_type = '8' then 4
    else v_stat_value + coalesce(p_modifier, 0)
  end;

  if p_roll_type = '8' then
    v_target_user_id := auth.uid();
    v_stat_label := 'Grande décision';
  end if;

  update public.game_rolls
  set status = 'cancelled'
  where room_id = p_room_id and status = 'pending';

  insert into public.game_rolls (
    room_id, created_by, target_character_id, target_user_id,
    stat_key, stat_label, stat_value, modifier, threshold, roll_type
  )
  values (
    p_room_id, auth.uid(), p_character_id, v_target_user_id,
    case when v_stat_key in (
      'strength', 'agility', 'dexterity', 'resistance',
      'intelligence', 'perception', 'charisma'
    ) then v_stat_key else 'strength' end,
    v_stat_label,
    v_stat_value,
    case when p_roll_type = '8' then 0 else coalesce(p_modifier, 0) end,
    v_threshold,
    p_roll_type
  )
  returning id into v_roll_id;

  insert into public.game_roll_cards (roll_id, card_index, card_number)
  select
    v_roll_id,
    row_number() over (order by gen_random_uuid())::integer,
    n
  from generate_series(1, p_roll_type::integer) numbers(n);

  return v_roll_id;
end;
$func$;

revoke all on function public.mythoria_create_card_roll(uuid, uuid, text, integer, text) from public;
grant execute on function public.mythoria_create_card_roll(uuid, uuid, text, integer, text) to authenticated;
