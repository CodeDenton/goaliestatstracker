"""Shots on goal a team's goalie faces in the 3rd period, by the score after two periods (NHL play-by-play).
Shows why goalies with high shot totals look better: teams that lead get outshot late.

Usage: python3 -I score_effects.py data/pbp
"""
import json, os, sys, collections, statistics as st
pbp = sys.argv[1]
third = collections.defaultdict(list)
for f in os.listdir(pbp):
    d = json.load(open(os.path.join(pbp, f)))
    hid, aid = d["homeTeam"]["id"], d["awayTeam"]["id"]
    score = {hid: 0, aid: 0}; shots3 = {hid: 0, aid: 0}
    for p in sorted(d["plays"], key=lambda p: p["sortOrder"]):
        per = p["periodDescriptor"]["number"]; det = p.get("details", {})
        if p["typeDescKey"] == "goal" and per <= 2: score[det["eventOwnerTeamId"]] += 1
        if p["typeDescKey"] in ("shot-on-goal", "goal") and per == 3:
            faced = hid if det.get("eventOwnerTeamId") == aid else aid
            shots3[faced] += 1
    for team, opp in ((hid, aid), (aid, hid)):
        m = score[team] - score[opp]
        k = "leading by 2+" if m >= 2 else "leading by 1" if m == 1 else "tied" if m == 0 else "trailing by 1" if m == -1 else "trailing by 2+"
        third[k].append(shots3[team])
for k in ("leading by 2+", "leading by 1", "tied", "trailing by 1", "trailing by 2+"):
    print(f"{k:<15} {st.mean(third[k]):.1f} shots  ({len(third[k])} team-games)")
