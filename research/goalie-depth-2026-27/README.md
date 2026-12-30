# Goalie depth research, 2026-27

The research behind epic #62: which new goalie stats measure a real skill, and which are mostly luck.
Run on 2026-12-29 over the season's first 625 regular-season games.

## The test
A stat is only worth showing if it describes the goalie, not his luck. Each goalie's odd-numbered games are
compared with his even-numbered games: if a stat is a skill, the two halves agree (**split-half r**). The
benchmark is save %, which at this point of the season barely repeats (**r = 0.04**).

## Findings
| Stat | Repeats? | Verdict |
|---|---|---|
| Freezes above expected | r = 0.38 | Built (#73, #74) |
| Rebounds allowed above expected | r = 0.19 | Built (#73, #74) |
| First shot of the game | r = 0.18, about 20 shots a goalie | Profile fact, not ranked |
| Cold shots (6+ min since the last) | none | Dropped |
| The 3 shots after a goal | r = −0.10 | Dropped |
| Consistency (good starts, blow-ups, spread) | r ≈ 0; good starts track GSAx (r = 0.83) | Dropped |
| Shot volume | strong pattern, but caused by the score | A post (#64), not a stat |
| Rest, back-to-backs, recent workload | no measurable effect | Dropped |
| Puck-playing | the NHL publishes no goalie tracking | Not possible |

- **Rebounds matter:** shots on goal off a rebound go in 17.9% of the time, against 10.8% overall. 11.8% of
  saves give up a rebound attempt within 3 seconds; 27.8% are frozen.
- **Shot volume:**
  - Full games with 40+ shots: .927; under 20: .870.
  - Leading teams face about 10 third-period shots, against 7.5 for trailing teams. Good games produce shots,
    not the other way round.
  - Within a game, a busy recent stretch doesn't help the next save.
- **Puck-playing:**
  - EDGE goalie endpoints are save % breakdowns only.
  - The stats API's `puckPossessions` report is skater Corsi.
  - Goal tracking replays are blocked.
  - Goalie giveaways (85% behind the goal line) were rejected as a proxy: they count bad puck plays, not
    active ones, and arenas log them up to 2× apart.

The full output of each script is in `results/`.

## Running it
Downloaded files go in `data/`, which is ignored by git. Keep them away from the scripts, and run Python with
`-I` so nothing in the data folder can be imported.

```sh
python3 -I fetch.py 20262027 625 data/pbp                                              # NHL play-by-play
python3 -I fetch_games.py https://creasevision-api.onrender.com 20262027 625 data/games   # our games with xG

python3 -I analyze.py data/pbp            # repeatability: rebounds, freezes, first/cold shots, after a goal
python3 -I expected.py data/pbp           # rebounds and freezes above expected
python3 -I consistency.py data/games      # good starts, blow-ups, spread
python3 -I workload.py data/games         # shot volume, rhythm, rest, workload
python3 -I score_effects.py data/pbp      # 3rd-period shots by score
python3 -I puckplay.py data/games goalie_counts.json   # after analyze.py
python3 -I goalie_events.py data/pbp      # every event a goalie appears in
python3 -I rink_adjust.py data/pbp        # rink-adjusted giveaways (the rejected proxy)
```

Rerun at the end of the season: every split-half r should rise with twice the sample.
