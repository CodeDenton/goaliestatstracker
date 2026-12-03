"""Train the expected-goals model from exported shots.

    model/.venv/bin/python model/train_xg.py shots.csv

Needs at least two seasons. Reports how well a model trained on every season but the latest
predicts the latest one, then refits on every season. Writes the model the API reads to apps/api/src/main/resources/xg-model.json
and the validation report to model/validation.json. See model/README.md.
"""
import csv
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
import xgboost as xgb
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score

from features import FEATURES, features, is_modelled
from parity import cases

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "apps/api/src/main/resources/xg-model.json"
VALIDATION_PATH = ROOT / "model/validation.json"
PARAMETERS = {"learning_rate": 0.05, "max_depth": 5, "min_child_weight": 20, "subsample": 0.8,
              "colsample_bytree": 0.8, "random_state": 0}
INTEGER_COLUMNS = {"x_coordinate", "y_coordinate", "attacked_net_x", "period",
                   "previous_x_coordinate", "previous_y_coordinate", "seconds_since_previous"}
BOOLEAN_COLUMNS = {"shooter_is_away", "previous_event_same_team"}


def read_shots(path):
    with open(path, newline="") as file:
        for row in csv.DictReader(file):
            shot = {}
            for key, value in row.items():
                if value == "":
                    shot[key] = None
                elif key in INTEGER_COLUMNS:
                    shot[key] = int(value)
                elif key in BOOLEAN_COLUMNS:
                    shot[key] = value == "t"
                else:
                    shot[key] = value
            yield shot


def calibration(probabilities, goals, bins=10):
    """Shots split into equal-sized groups by predicted xG: predicted vs actual goal rate in each."""
    order = np.argsort(probabilities)
    return [{"shots": int(len(part)),
             "predicted": round(float(probabilities[part].mean()), 4),
             "actual": round(float(goals[part].mean()), 4)}
            for part in np.array_split(order, bins)]


def fit(x, y, games):
    """Pick the number of trees by early stopping on a held-out 15% of games, then refit on every row."""
    held_out = np.isin(games, np.random.default_rng(0).choice(np.unique(games), size=len(np.unique(games)) * 15 // 100,
                                                               replace=False))
    tuned = xgb.XGBClassifier(n_estimators=3000, early_stopping_rounds=50, eval_metric="logloss", **PARAMETERS)
    tuned.fit(x[~held_out], y[~held_out], eval_set=[(x[held_out], y[held_out])], verbose=False)
    return xgb.XGBClassifier(n_estimators=tuned.best_iteration + 1, **PARAMETERS).fit(x, y)


def export_trees(model):
    """Each tree as flat arrays indexed by node. At a split, go left when the feature (as a 32-bit
    float) is below the threshold; a leaf has feature -1 and holds the value to add."""
    trees = []
    for dump in model.get_booster().get_dump(dump_format="json"):
        nodes = {}
        stack = [json.loads(dump)]
        while stack:
            node = stack.pop()
            nodes[node["nodeid"]] = node
            stack.extend(node.get("children", []))
        index = {node_id: i for i, node_id in enumerate(sorted(nodes))}
        tree = {"feature": [], "threshold": [], "left": [], "right": [], "value": []}
        for node_id in sorted(nodes):
            node = nodes[node_id]
            leaf = "leaf" in node
            tree["feature"].append(-1 if leaf else int(node["split"].removeprefix("f")))  # XGBoost names column i "fi"
            tree["threshold"].append(0.0 if leaf else float(np.float32(node["split_condition"])))
            tree["left"].append(-1 if leaf else index[node["yes"]])
            tree["right"].append(-1 if leaf else index[node["no"]])
            tree["value"].append(float(node["leaf"]) if leaf else 0.0)
        trees.append(tree)
    return trees


def margin(trees, base, row):
    """What the API computes: the base plus each tree's leaf value, then a logistic function."""
    total = base
    for tree in trees:
        i = 0
        while tree["feature"][i] >= 0:
            i = tree["left"][i] if np.float32(row[tree["feature"][i]]) < np.float32(tree["threshold"][i]) else tree["right"][i]
        total += tree["value"][i]
    return total


def main(csv_path):
    all_shots = list(read_shots(csv_path))
    shots = [shot for shot in all_shots if is_modelled(shot)]
    x = np.array([[features(shot)[name] for name in FEATURES] for shot in shots], dtype=np.float32)
    y = np.array([shot["outcome"] == "GOAL" for shot in shots], dtype=int)
    seasons = np.array([shot["season_id"] for shot in shots])
    games = np.array([shot["game_id"] for shot in shots])
    ordered = sorted(set(seasons))
    if len(ordered) < 2:
        sys.exit("Need at least two seasons of shots.")
    test = seasons == ordered[-1]
    train = ~test

    p = fit(x[train], y[train], games[train]).predict_proba(x[test])[:, 1]
    location = [FEATURES.index("distance"), FEATURES.index("angle")]
    p_location = fit(x[train][:, location], y[train], games[train]).predict_proba(x[test][:, location])[:, 1]
    validation = {
        "trainSeasons": ordered[:-1],
        "testSeason": ordered[-1],
        "testShots": int(test.sum()),
        "auc": round(roc_auc_score(y[test], p), 4),
        "locationOnlyAuc": round(roc_auc_score(y[test], p_location), 4),
        "logLoss": round(log_loss(y[test], p), 4),
        "brierScore": round(brier_score_loss(y[test], p), 4),
        "expectedGoals": round(float(p.sum()), 1),
        "actualGoals": int(y[test].sum()),
        "calibration": calibration(p, y[test]),
    }

    final = fit(x, y, games)
    trees = final.n_estimators
    exported = export_trees(final)
    raw = final.predict(x, output_margin=True)
    base = float(np.mean([raw[i] - margin(exported, 0.0, x[i]) for i in range(100)]))

    # Check the exported trees reproduce XGBoost.
    rng = np.random.default_rng(0)
    sample = rng.choice(len(x), size=2000, replace=False)
    worst = max(abs(margin(exported, base, x[i]) - raw[i]) for i in sample)
    if worst > 1e-4:
        sys.exit(f"Exported trees differ from XGBoost by {worst}.")

    model = {
        # A new name for every new model, so the API rescores stored shots after retraining.
        "name": "xgb-" + hashlib.sha256(json.dumps([FEATURES, base, exported]).encode()).hexdigest()[:12],
        "trainedOn": date.today().isoformat(),
        "seasons": ordered,
        "shots": int(len(y)),
        "features": FEATURES,
        "base": base,
        "trees": exported,
    }
    model["testCases"] = cases(model, all_shots)
    MODEL_PATH.write_text(json.dumps(model, separators=(",", ":")) + "\n")
    VALIDATION_PATH.write_text(json.dumps({"model": model["name"], "trainedOn": model["trainedOn"],
                                           "seasons": ordered, "shots": model["shots"], "trees": trees,
                                           **validation}, indent=2) + "\n")
    print(json.dumps({k: v for k, v in validation.items() if k != "calibration"}, indent=2))
    print(f"{trees} trees; exported trees match XGBoost within {worst:.1e}; {MODEL_PATH.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1])
