"""Consistency from stored per-start GSAx: good starts (GSAx >= 0), blow-ups (<= -1.5), game-to-game spread.

Usage: python3 -I consistency.py data/games
"""
import json, os, sys, math, collections, statistics as st
src = sys.argv[1]
starts = collections.defaultdict(list)  # goalie -> [(gameId, gsax, sv, shots)]
names = {}
for f in sorted(os.listdir(src)):
    try: d = json.load(open(os.path.join(src, f)))["game"]
    except Exception: continue
    for side in ("away", "home"):
        for g in d[side]["goalies"]:
            if g.get("starter") and g.get("gsax") is not None and (g.get("shotsAgainst") or 0) >= 10:
                starts[g["goalieId"]].append((d["gameId"], g["gsax"], g["savePctg"], g["shotsAgainst"]))
                names[g["goalieId"]] = g["name"]
def pearson(xs, ys):
    mx, my = st.mean(xs), st.mean(ys)
    sx = math.sqrt(sum((x-mx)**2 for x in xs)); sy = math.sqrt(sum((y-my)**2 for y in ys))
    return sum((x-mx)*(y-my) for x, y in zip(xs, ys))/(sx*sy)
GOOD, BAD = 0.0, -1.5   # GSAx per start: "gave the team a chance" vs "lost it for them"
rows = []
for g, s in starts.items():
    if len(s) < 12: continue
    good = sum(1 for x in s if x[1] >= GOOD) / len(s)
    bad = sum(1 for x in s if x[1] <= BAD) / len(s)
    sd = st.pstdev([x[1] for x in s])
    rows.append((g, len(s), good, bad, sd, sum(x[1] for x in s)))
allstarts = [x for s in starts.values() for x in s]
print(f"starts with 10+ shots: {len(allstarts)}; share with GSAx >= {GOOD}: {sum(1 for x in allstarts if x[1]>=GOOD)/len(allstarts):.0%}; "
      f"share <= {BAD}: {sum(1 for x in allstarts if x[1]<=BAD)/len(allstarts):.0%}")
for label, idx in (("good-start %", 2), ("blow-up %", 3), ("GSAx SD per start", 4)):
    xs, ys = [], []
    for g, n, *_ in rows:
        s = starts[g]; a = [x for x in s if x[0] % 2 == 0]; b = [x for x in s if x[0] % 2 == 1]
        if len(a) < 6 or len(b) < 6: continue
        f = (lambda L: sum(1 for x in L if x[1] >= GOOD)/len(L)) if idx == 2 else (lambda L: sum(1 for x in L if x[1] <= BAD)/len(L)) if idx == 3 else (lambda L: st.pstdev([x[1] for x in L]))
        xs.append(f(a)); ys.append(f(b))
    ranked = sorted(rows, key=lambda r: r[idx], reverse=(idx == 2))
    print(f"\n## {label}: split-half r={pearson(xs, ys):.2f} (n={len(xs)}), {len(rows)} goalies with 12+ starts")
    print("  best: " + "; ".join(f"{names[r[0]]} {r[idx]:.0%}" if idx < 4 else f"{names[r[0]]} {r[idx]:.2f}" for r in ranked[:5]))
    print("  worst: " + "; ".join(f"{names[r[0]]} {r[idx]:.0%}" if idx < 4 else f"{names[r[0]]} {r[idx]:.2f}" for r in ranked[-3:]))
# relation: does consistency add anything beyond total GSAx? correlation of good% with GSAx per start
print(f"\ncorr(good-start %, GSAx per start) = {pearson([r[2] for r in rows], [r[5]/r[1] for r in rows]):.2f}")
print(f"corr(GSAx SD, GSAx per start) = {pearson([r[4] for r in rows], [r[5]/r[1] for r in rows]):.2f}")
