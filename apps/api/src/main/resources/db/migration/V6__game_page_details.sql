-- Details the game page shows for each shot, read from the play-by-play we already download.
ALTER TABLE shot_events ADD COLUMN shooter_id BIGINT;
ALTER TABLE shot_events ADD COLUMN shooter_name VARCHAR(120);
ALTER TABLE shot_events ADD COLUMN shot_type VARCHAR(32);
ALTER TABLE shot_events ADD COLUMN period INTEGER;
ALTER TABLE shot_events ADD COLUMN period_type VARCHAR(3);
ALTER TABLE shot_events ADD COLUMN time_in_period VARCHAR(5);

-- REG, OT or SO: how the game ended, for "Final · OT" labels.
ALTER TABLE games ADD COLUMN last_period_type VARCHAR(3);

-- Re-import every game once: that fills the new columns and replaces each
-- game's shots, dropping shootout attempts that were wrongly stored as shots.
UPDATE games SET source_updated_at = NULL WHERE source_updated_at IS NOT NULL;
