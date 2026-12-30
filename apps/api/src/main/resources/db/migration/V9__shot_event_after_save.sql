-- What happened right after each save, for rebound control: REBOUND (the shooting team tried again within
-- 3 seconds), FROZEN (the goalie covered the puck and play stopped) or PLAY_ON. NULL for goals.
-- rebound_on_net and rebound_goal say how far a rebound got.
ALTER TABLE shot_events ADD COLUMN after_save VARCHAR(16);
ALTER TABLE shot_events ADD COLUMN rebound_on_net BOOLEAN;
ALTER TABLE shot_events ADD COLUMN rebound_goal BOOLEAN;
ALTER TABLE shot_events ADD CONSTRAINT ck_shot_events_after_save CHECK (after_save IN ('REBOUND', 'FROZEN', 'PLAY_ON'));

-- Re-import every stored game once so its saves get these columns.
UPDATE games SET source_updated_at = NULL WHERE source_updated_at IS NOT NULL;
