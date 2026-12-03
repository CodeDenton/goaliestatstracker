-- Every stored shot on goal with what the xG features need. Run with psql's \copy (see model/README.md).
SELECT
    s.season_id,
    s.game_id,
    s.nhl_event_id,
    s.outcome,
    s.x_coordinate,
    s.y_coordinate,
    s.attacked_net_x,
    s.shot_type,
    s.period,
    s.situation_code,
    s.defending_team_id = g.home_team_id AS shooter_is_away,
    s.previous_event_type,
    s.previous_event_same_team,
    s.previous_x_coordinate,
    s.previous_y_coordinate,
    s.seconds_since_previous
FROM shot_events s
JOIN games g ON g.id = s.game_id
ORDER BY s.game_id, s.nhl_event_id
