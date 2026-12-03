-- Inputs for the expected-goals model, read from the play-by-play we already download.
-- situation_code is the NHL's four digits: away goalie in net (1/0), away skaters, home skaters, home goalie in net.
ALTER TABLE shot_events ADD COLUMN shooter_id BIGINT;
ALTER TABLE shot_events ADD COLUMN situation_code VARCHAR(4);

-- The play just before the shot in the same period: what it was, where, how long before,
-- and whether the shooting team made it. A shot right after its own team's shot is a rebound;
-- one shortly after an event in the other end is a rush.
ALTER TABLE shot_events ADD COLUMN previous_event_type VARCHAR(32);
ALTER TABLE shot_events ADD COLUMN previous_event_same_team BOOLEAN;
ALTER TABLE shot_events ADD COLUMN previous_x_coordinate INTEGER;
ALTER TABLE shot_events ADD COLUMN previous_y_coordinate INTEGER;
ALTER TABLE shot_events ADD COLUMN seconds_since_previous INTEGER;

-- Re-import every stored game once so its shots get these columns.
UPDATE games SET source_updated_at = NULL WHERE source_updated_at IS NOT NULL;
