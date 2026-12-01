-- Shot zones (and later shot distance and angle) are measured to the net the shooter attacked,
-- which coordinates alone cannot tell us. Store that net on each shot. Existing shots stay NULL
-- (unknown) until re-imported, and their games are marked incomplete so the next refresh fills it in.
ALTER TABLE shot_events ADD COLUMN attacked_net_x INTEGER;
ALTER TABLE shot_events ADD CONSTRAINT ck_shot_events_attacked_net CHECK (attacked_net_x IN (-89, 89));

UPDATE games SET source_updated_at = NULL
WHERE EXISTS (SELECT 1 FROM shot_events s WHERE s.game_id = games.id);

-- The importer replaces a game's zone rows by game_id on every import.
CREATE INDEX idx_shot_zone_aggregates_game_scope ON shot_zone_aggregates (game_id, scope);
