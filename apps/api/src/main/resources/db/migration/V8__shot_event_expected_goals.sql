-- Expected goals for each shot on goal, and the model that scored it. xg stays NULL for shots the
-- model leaves out (penalty shots, unknown net, games outside the regular season). Existing shots
-- have no model yet, so the next refresh scores them; a new model rescores every shot the same way.
ALTER TABLE shot_events ADD COLUMN xg DOUBLE PRECISION;
ALTER TABLE shot_events ADD COLUMN xg_model VARCHAR(40);
ALTER TABLE shot_events ADD CONSTRAINT ck_shot_events_xg CHECK (xg >= 0 AND xg <= 1);
