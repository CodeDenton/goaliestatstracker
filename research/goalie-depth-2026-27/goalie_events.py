"""Every play-by-play event a goalie is attached to, and every stoppage reason: the search for puck-playing data.

Usage: python3 -I goalie_events.py data/pbp
"""
import json, os, sys, collections
pbp = sys.argv[1]
reasons = collections.Counter(); sec = collections.Counter(); goalie_events = collections.Counter(); keys = collections.Counter()
penalties = collections.Counter(); gv_zone = collections.Counter(); gv_behind = 0; gv_total = 0
for f in os.listdir(pbp):
    d = json.load(open(os.path.join(pbp, f)))
    goalies = {r["playerId"] for r in d["rosterSpots"] if r["positionCode"] == "G"}
    for p in d["plays"]:
        det = p.get("details", {}); t = p["typeDescKey"]
        if t == "stoppage":
            reasons[det.get("reason")] += 1
            if det.get("secondaryReason"): sec[det.get("secondaryReason")] += 1
        for k, v in det.items():
            if k.endswith("PlayerId") or k.endswith("playerId") or k == "playerId":
                if v in goalies and k != "goalieInNetId":
                    goalie_events[(t, k)] += 1
                    if t == "penalty": penalties[det.get("descKey")] += 1
        if t == "giveaway" and det.get("playerId") in goalies:
            gv_total += 1; gv_zone[det.get("zoneCode")] += 1
            if det.get("xCoord") is not None and abs(det["xCoord"]) > 89: gv_behind += 1
print("events with a goalie attached:", goalie_events.most_common())
print("goalie penalties:", penalties.most_common())
print(f"goalie giveaways: {gv_total}, by zone {dict(gv_zone)}, behind the goal line {gv_behind}")
print("stoppage reasons:", reasons.most_common())
print("secondary reasons:", sec.most_common(15))
