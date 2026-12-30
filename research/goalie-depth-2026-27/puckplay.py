"""Do goalies who play the puck more (by giveaways) face easier shots? League-wide and same-team pairs.
Run analyze.py first for goalie_counts.json.

Usage: python3 -I puckplay.py data/games goalie_counts.json
"""
import json, os, sys, math, collections, statistics as st
games_dir, counts_path = sys.argv[1], sys.argv[2]
counts = json.load(open(counts_path))
faced = collections.defaultdict(list); team = {}
for f in os.listdir(games_dir):
    try: d = json.load(open(os.path.join(games_dir, f)))
    except Exception: continue
    for side in ("away", "home"):
        for g in d["game"][side]["goalies"]:
            team.setdefault(g["goalieId"], collections.Counter())[d["game"][side]["abbreviation"]] += 1
    for s in d["shots"]:
        if s.get("xg") is not None: faced[s["goalieId"]].append(s["xg"])
def pearson(xs, ys):
    mx, my = st.mean(xs), st.mean(ys)
    sx = math.sqrt(sum((x-mx)**2 for x in xs)); sy = math.sqrt(sum((y-my)**2 for y in ys))
    return sum((x-mx)*(y-my) for x, y in zip(xs, ys))/(sx*sy)
rows = []
for gid, c in counts.items():
    g = int(gid); gp = c.get("games", 0)
    if gp < 8 or len(faced[g]) < 150: continue
    plays = (c.get("giveaways", 0) + c.get("takeaways", 0)) / gp
    xs = faced[g]
    rows.append(dict(g=g, name=c["name"], team=team[g].most_common(1)[0][0], gp=gp, plays=plays,
                     gv=c.get("giveaways", 0)/gp, tk=c.get("takeaways", 0)/gp,
                     xg=st.mean(xs), hd=sum(1 for x in xs if x >= 0.15)/len(xs), shots_pg=len(xs)/gp))
print(f"{len(rows)} goalies (8+ GP)")
print(f"league-wide: corr(puck plays/game, xG per shot faced) = {pearson([r['plays'] for r in rows],[r['xg'] for r in rows]):.2f}; "
      f"corr(puck plays, HD share) = {pearson([r['plays'] for r in rows],[r['hd'] for r in rows]):.2f}; "
      f"corr(puck plays, shots faced/game) = {pearson([r['plays'] for r in rows],[r['shots_pg'] for r in rows]):.2f}")
# within team: pairs of goalies on the same team
byteam = collections.defaultdict(list)
for r in rows: byteam[r["team"]].append(r)
dp, dx, dh = [], [], []
print("\nsame-team pairs (more active goalie first): puck plays/game, xG per shot, HD share")
for t, rs in sorted(byteam.items()):
    if len(rs) < 2: continue
    rs = sorted(rs, key=lambda r: r["plays"], reverse=True)[:2]
    a, b = rs
    dp.append(a["plays"]-b["plays"]); dx.append(a["xg"]-b["xg"]); dh.append(a["hd"]-b["hd"])
    print(f"  {t}: {a['name']} {a['plays']:.2f} / {a['xg']:.3f} / {a['hd']:.1%}  vs  {b['name']} {b['plays']:.2f} / {b['xg']:.3f} / {b['hd']:.1%}")
easier = sum(1 for x in dx if x < 0)
print(f"\n{len(dx)} pairs: the more active puck-player faced lower xG per shot in {easier}; mean difference {st.mean(dx):+.4f} xG/shot, "
      f"HD share {st.mean(dh):+.1%}; corr(diff plays, diff xG) = {pearson(dp, dx):.2f}")
