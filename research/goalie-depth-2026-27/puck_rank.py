"""Goalies ranked by recorded puck plays per game (giveaways, assists), before the rink adjustment.

Usage: python3 -I puck_rank.py data/pbp
"""
import json, os, sys, collections, math
pbp = sys.argv[1]
names = {}; gp = collections.Counter(); gv = collections.Counter(); gv_behind = collections.Counter(); ast = collections.Counter(); toi_games = collections.Counter()
for f in os.listdir(pbp):
    d = json.load(open(os.path.join(pbp, f)))
    goalies = {r["playerId"] for r in d["rosterSpots"] if r["positionCode"] == "G"}
    for r in d["rosterSpots"]:
        if r["positionCode"] == "G": names[r["playerId"]] = f'{r["firstName"]["default"]} {r["lastName"]["default"]}'
    faced = set()
    for p in d["plays"]:
        det = p.get("details", {}); t = p["typeDescKey"]
        if det.get("goalieInNetId"): faced.add(det["goalieInNetId"])
        if t == "giveaway" and det.get("playerId") in goalies:
            gv[det["playerId"]] += 1
            if det.get("xCoord") is not None and abs(det["xCoord"]) > 89: gv_behind[det["playerId"]] += 1
        if t == "goal":
            for k in ("assist1PlayerId", "assist2PlayerId"):
                if det.get(k) in goalies: ast[det[k]] += 1
    for g in faced: gp[g] += 1
rows = [(g, gv[g] / gp[g], gv[g], gv_behind[g], ast[g], gp[g]) for g in gp if gp[g] >= 10]
rows.sort(key=lambda r: r[1], reverse=True)
print("most active (recorded puck plays per game): giveaways (behind the net), assists, GP")
for g, rate, n, b, a, n_gp in rows[:12]:
    print(f"  {names[g]:<22} {rate:.2f}/game  GV {n} ({b} behind net)  A {a}  GP {n_gp}")
print("least active:")
for g, rate, n, b, a, n_gp in rows[-6:]:
    print(f"  {names[g]:<22} {rate:.2f}/game  GV {n}  A {a}  GP {n_gp}")
print("assist leaders:", "; ".join(f"{names[g]} {a}" for g, a in ast.most_common(6)))
