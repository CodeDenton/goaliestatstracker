"""Goalie giveaways per game, adjusted for each arena's scorekeepers (they log giveaways up to 2x apart).
This was the puck-playing proxy that was tested and rejected: giveaways show bad puck plays, not active ones.

Usage: python3 -I rink_adjust.py data/pbp
"""
import json, os, sys, collections, math, statistics as st
pbp = sys.argv[1]
games = []; names = {}
for f in os.listdir(pbp):
    d = json.load(open(os.path.join(pbp, f)))
    goalies = {r["playerId"] for r in d["rosterSpots"] if r["positionCode"] == "G"}
    for r in d["rosterSpots"]:
        if r["positionCode"] == "G": names[r["playerId"]] = f'{r["firstName"]["default"]} {r["lastName"]["default"]}'
    played = {p["details"]["goalieInNetId"] for p in d["plays"] if p.get("details", {}).get("goalieInNetId")}
    gv = collections.Counter(p["details"]["playerId"] for p in d["plays"] if p["typeDescKey"] == "giveaway" and p.get("details", {}).get("playerId") in goalies)
    games.append((d["id"], d["homeTeam"]["abbrev"], gv, played))
lg = sum(sum(g[2].values()) for g in games) / sum(len(g[3]) for g in games)
arena = collections.defaultdict(lambda: [0, 0])
for _, a, gv, played in games: arena[a][0] += sum(gv.values()); arena[a][1] += len(played)
print("goalie giveaways per goalie-game by arena:", ", ".join(f"{a} {n / gp:.2f}" for a, (n, gp) in sorted(arena.items(), key=lambda x: x[1][0] / x[1][1])))
factor = {a: ((n + 40 * lg) / (gp + 40)) / lg for a, (n, gp) in arena.items()}  # shrunk toward the league rate
raw = collections.Counter(); adj = collections.Counter(); gp = collections.Counter()
halves = collections.defaultdict(lambda: [[0, 0], [0, 0]])
for gid, a, gv, played in games:
    for g in played:
        gp[g] += 1; raw[g] += gv[g]; adj[g] += gv[g] / factor[a]
        h = halves[g][gid % 2]; h[0] += gv[g] / factor[a]; h[1] += 1
rows = sorted(((g, adj[g] / gp[g], raw[g] / gp[g], gp[g]) for g in gp if gp[g] >= 10), key=lambda r: r[1], reverse=True)
for g, a, r, n in rows[:10]: print(f"  {names[g]:<22} {a:.2f} adjusted ({r:.2f} raw), GP {n}")
pairs = [(h[0][0] / h[0][1], h[1][0] / h[1][1]) for g, *_ in rows for h in [halves[g]] if h[0][1] >= 5 and h[1][1] >= 5]
xs, ys = zip(*pairs); mx, my = st.mean(xs), st.mean(ys)
r = sum((x-mx)*(y-my) for x, y in pairs) / math.sqrt(sum((x-mx)**2 for x in xs) * sum((y-my)**2 for y in ys))
print(f"split-half r = {r:.2f} (n={len(pairs)})")
