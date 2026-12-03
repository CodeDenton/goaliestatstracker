# Historical goalie data model

This schema separates a goalie's stable identity from data that changes by season, team, or game. That makes it possible to support historical leaderboards, traded goalies, game logs, and future shot-zone analytics without overwriting prior seasons.

```text
goalies ──< goalie_team_stints >── teams
   │                 │
   │                 └──< goalie_season_stats
   │
   ├──< goalie_game_stats >── games >── seasons
   └──< shot_zone_aggregates >── seasons / optional games

data_sources ──< import_runs
model_versions
```

## Core tables

- `goalies` stores the NHL player ID and stable biography: name, height, weight, catching hand, birth information, nationality, position, and headshot.
- `seasons` stores NHL season IDs such as `20262027` and their human-readable labels.
- `teams` stores team identity and branding separately from player data.
- `goalie_team_stints` represents a goalie on a team in a season. A goalie can have multiple stints, which supports trades.
- `goalie_season_stats` stores one season-stat line per stint.
- `games` and `goalie_game_stats` support future game logs and per-game goalie views.
- `shot_zone_aggregates` supports both season and game shot-zone summaries, without committing to raw event storage before the source is validated.
- `shot_events` stores every shot on goal (never missed or blocked shots, and never shootout attempts) with its location, the net attacked, shooter, shot type, period and time. For the expected-goals model it also stores the NHL situation code (skaters and goalies on the ice) and the play just before the shot in the same period: its type, location, seconds before the shot, and whether the shooting team made it. `xg` is the shot's expected goals and `xg_model` names the model that scored it (see [model/README.md](../model/README.md)).
- `data_sources`, `import_runs`, and `model_versions` make imports and calculated metrics attributable and observable.

## Migration and deployment behavior

Flyway owns the production schema. Hibernate runs with `ddl-auto=validate`, which verifies that entity mappings agree with the migrated schema but never creates, alters, or drops production tables.

The first Flyway migration records the legacy Hibernate schema. For the existing Supabase database, Flyway baselines at version 1 and then applies version 2, retaining the current 2026-27 snapshot. Fresh databases apply both migrations normally.

The current NHL importer still writes the legacy current-season snapshot and fills stable goalie biography fields from NHL roster data. Deliberate historical season imports read regular-season goalie/team-split rows and upsert `goalie_team_stints` plus `goalie_season_stats`; playoff and aggregate rows are excluded.
