-- games.source_updated_at now marks a fully committed game import. Imports before
-- this version were not atomic, so trust only games whose shot events were stored;
-- the rest stay NULL and are imported again by the next refresh.
UPDATE games
SET source_updated_at = CURRENT_TIMESTAMP
WHERE source_updated_at IS NULL
  AND EXISTS (SELECT 1 FROM shot_events s WHERE s.game_id = games.id);
