-- Mythoria : activer les notifications temps réel des salles.
-- À exécuter une seule fois après database/session-system.sql.

alter publication supabase_realtime
  add table public.game_rooms;

alter publication supabase_realtime
  add table public.game_room_players;
