# Expected goals (xG) model

Expected goals is the chance that a shot on goal goes in, given where it came from and what led to it. Add it up over a goalie's shots faced and you get the number of goals an average goalie would have allowed. Goals saved above expected (GSAx) is that number minus the goals actually allowed.

The model is a set of gradient-boosted decision trees (XGBoost), the same kind of model MoneyPuck and Evolving-Hockey use. It reads the features in [`features.py`](features.py): distance and angle to the net, shot type, skaters on the ice, rebounds, rushes, and the play before the shot.

- [`xg-model.json`](../apps/api/src/main/resources/xg-model.json) holds the trees, which the API reads.
- [`validation.json`](validation.json) holds how well the model predicted a season it never saw.
- Training runs on your machine, never on the server.

Only shots on goal are modelled; missed and blocked shots are not stored. Penalty shots and empty-net shots are left out.

## Current results

Trained on 2023-24 and 2024-25, then tested on 2025-26 (72,525 shots):

| | |
|---|---|
| AUC (how often a goal is rated more dangerous than a save) | **0.773** |
| AUC with only distance and angle | 0.719 |
| Expected vs actual goals | 7,753 vs 7,572 (2.4% high) |
| Worst of ten calibration groups | the most dangerous tenth: 33.5% predicted, 31.1% actual |

The model in `xg-model.json` is then refit on all three seasons.

## Retraining

1. Import the training seasons into a **local** database, about 15 minutes per season:

   ```bash
   docker compose up -d postgres
   cd apps/api
   for season in 20232024 20242025 20252026; do
     ./mvnw spring-boot:run -Dspring-boot.run.arguments="--spring.main.web-application-type=none --nhl.import-game-season=$season"
   done
   cd ../..
   ```

2. Set up Python once:

   ```bash
   python3 -m venv model/.venv
   model/.venv/bin/pip install -r model/requirements.txt
   ```

3. Export the shots and train. The seasons are listed in `export_shots.sql`; the latest is the test season.

   ```bash
   docker compose exec -T postgres psql -U creasevision -q \
     -c "\copy ($(grep -v '^--' model/export_shots.sql | tr '\n' ' ')) to stdout csv header" > shots.csv
   model/.venv/bin/python model/train_xg.py shots.csv
   ```

   The script works in two steps:
   - It trains on every season but the latest and tests on the latest.
   - It refits on every season, then writes `xg-model.json` and `validation.json`.

   Each fit picks its number of trees by holding out 15% of its games.

   It also checks that the exported trees give the same answers as XGBoost.

4. Run the feature tests: `model/.venv/bin/python -m unittest discover model`.

If you change a feature, make the same change in `XgFeatures.java`. `train_xg.py` writes about 40 test shots into `xg-model.json`, picked to cover every feature, so `XgModelTest` can check the two match (`model/parity.py` regenerates them without retraining).

## How the API uses it

`XgModel` loads `xg-model.json` at startup, and `XgFeatures` is a line-for-line Java copy of `features.py`.

- **New shots** are scored as they are imported.
- **Stored shots** are scored by the nightly refresh: it scores every shot whose `xg_model` is not the current model's name.
- **After retraining**, the model's name changes. The next refresh then rescores every stored shot with the new model.
- **After changing a feature**, bump `XgFeatures.VERSION`. It is part of the name stored with each shot, so stored shots are rescored too.
- Only regular-season games are scored, since the model was trained on them.

`XgModelTest` rebuilds the features for every test shot in `xg-model.json` and checks both the features and the xG against Python's. If the Java and Python features ever disagree, the API's tests fail.

## Reading the validation numbers

- **auc**: 0.5 is a coin flip and 1.0 is perfect. Shots-on-goal models usually land around 0.75–0.78. MoneyPuck reports 0.81, but it also models missed shots, which are easier to tell apart from goals.
- **locationOnlyAuc**: the same score for a model that knows only distance and angle. It shows what the other features add.
- **expectedGoals vs actualGoals**: these should be close for the test season.
- **calibration**: test shots split into ten equal groups by xG. In each group, the predicted and actual goal rates should be close.
