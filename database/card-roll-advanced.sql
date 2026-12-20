-- Migration Mythoria : jets de cartes à 8, 20 ou 50.
-- À exécuter après database/card-roll-system.sql.
alter table public.game_rolls add column if not exists roll_type text not null default '20';
alter table public.game_rolls alter column target_character_id drop not null;
alter table public.game_rolls drop constraint if exists game_rolls_roll_type_check;
alter table public.game_rolls add constraint game_rolls_roll_type_check check(roll_type in('8','20','50'));
alter table public.game_rolls drop constraint if exists game_rolls_card_index_check;
alter table public.game_rolls add constraint game_rolls_card_index_check check(selected_card_index is null or selected_card_index between 1 and 50);
alter table public.game_rolls drop constraint if exists game_rolls_result_number_check;
alter table public.game_rolls add constraint game_rolls_result_number_check check(result_number is null or result_number between 1 and 50);
alter table public.game_roll_cards drop constraint if exists game_roll_cards_card_index_check;
alter table public.game_roll_cards add constraint game_roll_cards_card_index_check check(card_index between 1 and 50);
alter table public.game_roll_cards drop constraint if exists game_roll_cards_card_number_check;
alter table public.game_roll_cards add constraint game_roll_cards_card_number_check check(card_number between 1 and 50);
drop function if exists public.mythoria_create_card_roll(uuid,uuid,text,integer);
create or replace function public.mythoria_create_card_roll(p_room_id uuid,p_character_id uuid,p_stat_key text,p_modifier integer default 0,p_roll_type text default '20')
returns uuid language plpgsql security definer set search_path=public as $func$
declare v_roll_id uuid;v_target_user_id uuid;v_stat_value integer;v_stat_label text;v_threshold integer;
begin
if not public.mythoria_is_admin() then raise exception 'Seul le maître du jeu peut préparer un jet.';end if;
if not exists(select 1 from public.game_rooms where id=p_room_id and status='running') then raise exception 'La salle doit être en cours pour préparer un jet.';end if;
if p_roll_type not in('8','20','50') then raise exception 'Version de jet invalide.';end if;
if p_roll_type <> '8' and p_stat_key not in('strength','agility','dexterity','resistance','intelligence','perception','charisma') then raise exception 'Statistique invalide.';end if;
if p_roll_type <> '8' and p_character_id is null then raise exception 'Choisis le joueur qui doit lancer les cartes.';end if;
if p_character_id is not null then
  select c.user_id,case p_stat_key when 'strength' then c.strength when 'agility' then c.agility when 'dexterity' then c.dexterity when 'resistance' then c.resistance when 'intelligence' then c.intelligence when 'perception' then c.perception when 'charisma' then c.charisma end,
  case p_stat_key when 'strength' then 'Force' when 'agility' then 'Agilité' when 'dexterity' then 'Dextérité' when 'resistance' then 'Résistance' when 'intelligence' then 'Intelligence' when 'perception' then 'Perception' when 'charisma' then 'Charisme' end
  into v_target_user_id,v_stat_value,v_stat_label from public.characters c join public.game_room_players rp on rp.character_id=c.id and rp.room_id=p_room_id where c.id=p_character_id;
  if not found then raise exception 'Ce personnage ne participe pas à cette salle.';end if;
else
  v_stat_value:=0; v_stat_label:='Grande décision';
end if;
v_threshold:=case when p_roll_type='8' then 4 else v_stat_value+coalesce(p_modifier,0) end;
if p_roll_type='8' then v_target_user_id:=auth.uid();v_stat_label:='Grande décision';end if;
update public.game_rolls set status='cancelled' where room_id=p_room_id and status='pending';
insert into public.game_rolls(room_id,created_by,target_character_id,target_user_id,stat_key,stat_label,stat_value,modifier,threshold,roll_type)
values(p_room_id,auth.uid(),p_character_id,v_target_user_id,p_stat_key,v_stat_label,v_stat_value,case when p_roll_type='8' then 0 else coalesce(p_modifier,0) end,v_threshold,p_roll_type) returning id into v_roll_id;
insert into public.game_roll_cards(roll_id,card_index,card_number) select v_roll_id,row_number() over(order by gen_random_uuid())::integer,n from generate_series(1,p_roll_type::integer) numbers(n);
return v_roll_id;end;$func$;
create or replace function public.mythoria_draw_card(p_roll_id uuid,p_card_index integer)
returns public.game_rolls language plpgsql security definer set search_path=public as $func$
declare v_roll public.game_rolls%rowtype;v_number integer;v_outcome text;
begin
select * into v_roll from public.game_rolls where id=p_roll_id for update;
if not found then raise exception 'Ce jet est introuvable.';end if;
if p_card_index<1 or p_card_index>v_roll.roll_type::integer then raise exception 'Carte invalide.';end if;
if v_roll.status<>'pending' then raise exception 'Ce jet a déjà été joué.';end if;
if not exists(select 1 from public.game_rooms where id=v_roll.room_id and status='running') then raise exception 'La session n’est plus en cours.';end if;
if v_roll.target_user_id<>auth.uid() then raise exception 'Seul le lanceur autorisé peut choisir une carte.';end if;
select card_number into v_number from public.game_roll_cards where roll_id=p_roll_id and card_index=p_card_index and revealed_at is null for update;
if not found then raise exception 'Cette carte a déjà été révélée.';end if;
v_outcome:=case when v_number=1 then 'critical_success' when v_number=v_roll.roll_type::integer then 'critical_failure' when v_number<=v_roll.threshold then 'success' else 'failure' end;
update public.game_roll_cards set revealed_at=now() where roll_id=p_roll_id and card_index=p_card_index;
update public.game_rolls set status='resolved',selected_card_index=p_card_index,result_number=v_number,outcome=v_outcome,drawn_at=now() where id=p_roll_id returning * into v_roll;
return v_roll;end;$func$;
revoke all on function public.mythoria_create_card_roll(uuid,uuid,text,integer,text) from public;
revoke all on function public.mythoria_draw_card(uuid,integer) from public;
grant execute on function public.mythoria_create_card_roll(uuid,uuid,text,integer,text) to authenticated;
grant execute on function public.mythoria_draw_card(uuid,integer) to authenticated;
