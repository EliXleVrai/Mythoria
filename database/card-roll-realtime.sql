-- À exécuter une seule fois après database/card-roll-system.sql.
alter publication supabase_realtime
  add table public.game_rolls;

alter publication supabase_realtime
  add table public.game_roll_cards;
