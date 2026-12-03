"""Test shots for the API: raw shot_events fields with the features and xG Python computes for them.

The API's tests rebuild the features from the raw fields in Java and run its own tree walk, so a
difference in either the features or the scoring fails a test. train_xg.py writes these into
xg-model.json; to refresh them without retraining:

    model/.venv/bin/python model/parity.py shots.csv
"""
import json
import sys

import numpy as np

from features import FEATURES, features, is_modelled

RAW_FIELDS = ["x_coordinate", "y_coordinate", "attacked_net_x", "shot_type", "period", "situation_code",
              "shooter_is_away", "previous_event_type", "previous_event_same_team",
              "previous_x_coordinate", "previous_y_coordinate", "seconds_since_previous"]

# Each kind of shot the features treat differently, so every branch is exercised.
KINDS = [
    lambda s, f: True,
    lambda s, f: f["rebound"] == 1,
    lambda s, f: f["rebound"] == 1 and f["rebound_angle_change"] > 20,
    lambda s, f: f["rush"] == 1,
    lambda s, f: f["power_play"] == 1,
    lambda s, f: f["short_handed"] == 1,
    lambda s, f: f["extra_attacker"] == 1,
    lambda s, f: f["overtime"] == 1,
    lambda s, f: f["angle"] > 90,
    lambda s, f: s["shooter_is_away"],
    lambda s, f: s["attacked_net_x"] < 0,
    lambda s, f: s["previous_event_type"] is None,
    lambda s, f: s["previous_event_type"] is not None and s["previous_x_coordinate"] is None,
    lambda s, f: s["previous_event_type"] not in (None, "faceoff", "hit", "giveaway", "takeaway",
                                                  "blocked-shot", "missed-shot", "shot-on-goal"),
    lambda s, f: (s["seconds_since_previous"] or 0) > 120,
    lambda s, f: f["movement_speed"] == 100,
    *[lambda s, f, t=t: s["shot_type"] == t
      for t in ("snap", "slap", "backhand", "tip-in", "deflected", "wrap-around", "poke", None)],
]


def score(model, row):
    total = model["base"]
    for tree in model["trees"]:
        i = 0
        while tree["feature"][i] >= 0:
            below = np.float32(row[tree["feature"][i]]) < np.float32(tree["threshold"][i])
            i = tree["left"][i] if below else tree["right"][i]
        total += tree["value"][i]
    return float(1 / (1 + np.exp(-total)))


def cases(model, shots, per_kind=2):
    shuffled = [shots[i] for i in np.random.default_rng(0).permutation(len(shots))]
    chosen, seen = [], set()
    for kind in KINDS:
        found = 0
        for shot in shuffled:
            key = (shot["game_id"], shot["nhl_event_id"])
            if found == per_kind:
                break
            if key in seen or not is_modelled(shot):
                continue
            f = features(shot)
            if kind(shot, f):
                seen.add(key)
                found += 1
                chosen.append({"shot": {field: shot[field] for field in RAW_FIELDS},
                               "features": [f[name] for name in FEATURES],
                               "xg": score(model, [f[name] for name in FEATURES])})
    # Shots the model leaves out must score as null in the API too.
    for shot in shuffled:
        if not is_modelled(shot) and shot["attacked_net_x"] is not None:
            chosen.append({"shot": {field: shot[field] for field in RAW_FIELDS}, "features": None, "xg": None})
            break
    return chosen


if __name__ == "__main__":
    from pathlib import Path
    from train_xg import MODEL_PATH, read_shots

    model = json.loads(MODEL_PATH.read_text())
    model["testCases"] = cases(model, list(read_shots(sys.argv[1])))
    MODEL_PATH.write_text(json.dumps(model, separators=(",", ":")) + "\n")
    print(f"{len(model['testCases'])} test shots written to {Path(MODEL_PATH).name}")
