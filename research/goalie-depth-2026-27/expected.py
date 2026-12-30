"""Rebounds and freezes above expected (league rate by shot type x distance band x strength), and how much
each repeats. The basis for #73 and #74.

Usage: python3 -I expected.py data/pbp
"""
import json, os, sys, math, collections, statistics as st
pbp = sys.argv[1]
ATT = {"shot-on-goal", "goal", "missed-shot", "blocked-shot"}
def secs(p):
    m, s = p["timeInPeriod"].split(":"); return (p["periodDescriptor"]["number"]-1)*1200 + int(m)*60 + int(s)
def band(det):
    x, y = det.get("xCoord"), det.get("yCoord")
    if x is None or y is None: return "?"
    d = math.hypot(89 - abs(x), y)
    return "0-15" if d < 15 else "15-30" if d < 30 else "30-45" if d < 45 else "45+"
saves = []  # (goalie, gameId, bucket, rebound, freeze)
names = {}
for f in sorted(os.listdir(pbp)):
    d = json.load(open(os.path.join(pbp, f)))
    if d.get("gameType") != 2: continue
    for r in d["rosterSpots"]:
        if r["positionCode"] == "G": names[r["playerId"]] = f'{r["firstName"]["default"]} {r["lastName"]["default"]}'
    plays = sorted((p for p in d["plays"] if p["periodDescriptor"].get("periodType") != "SO"), key=lambda p: p["sortOrder"])
    for i, p in enumerate(plays):
        if p["typeDescKey"] != "shot-on-goal": continue
        det = p.get("details", {}); g = det.get("goalieInNetId")
        if not g: continue
        nxt = next((q for q in plays[i+1:i+6] if q["typeDescKey"] != "delayed-penalty"), None)
        reb = frz = 0
        if nxt and nxt["periodDescriptor"]["number"] == p["periodDescriptor"]["number"]:
            nd = nxt.get("details", {})
            if nxt["typeDescKey"] in ATT and nd.get("eventOwnerTeamId") == det.get("eventOwnerTeamId") and secs(nxt) - secs(p) <= 3: reb = 1
            elif nxt["typeDescKey"] == "stoppage" and nd.get("reason") == "goalie-stopped-after-sog": frz = 1
        strength = "EV" if p.get("situationCode") in ("1551",) else "OTHER"
        saves.append((g, d["id"], (det.get("shotType", "?"), band(det), strength), reb, frz))
rate = {}
for k in ("reb", "frz"):
    idx = 3 if k == "reb" else 4
    agg = collections.defaultdict(lambda: [0, 0])
    for s in saves: agg[s[2]][0] += s[idx]; agg[s[2]][1] += 1
    rate[k] = {b: n / c for b, (n, c) in agg.items()}
def pearson(xs, ys):
    mx, my = st.mean(xs), st.mean(ys)
    sx = math.sqrt(sum((x-mx)**2 for x in xs)); sy = math.sqrt(sum((y-my)**2 for y in ys))
    return sum((x-mx)*(y-my) for x, y in zip(xs, ys))/(sx*sy)
per = collections.defaultdict(lambda: [[0, 0.0, 0, 0.0, 0], [0, 0.0, 0, 0.0, 0]])  # reb, xreb, frz, xfrz, n per half
for g, gid, b, reb, frz in saves:
    h = per[g][gid % 2]; h[0] += reb; h[1] += rate["reb"][b]; h[2] += frz; h[3] += rate["frz"][b]; h[4] += 1
for label, a, e, better in (("Rebounds above expected per 100 saves", 0, 1, -1), ("Freezes above expected per 100 saves", 2, 3, 1)):
    xs, ys, rows = [], [], []
    for g, (h0, h1) in per.items():
        n = h0[4] + h1[4]
        if n < 250: continue
        rows.append((g, 100 * ((h0[a]+h1[a]) - (h0[e]+h1[e])) / n, n))
        if h0[4] >= 100 and h1[4] >= 100:
            xs.append((h0[a]-h0[e]) / h0[4]); ys.append((h1[a]-h1[e]) / h1[4])
    r = pearson(xs, ys)
    rows.sort(key=lambda x: x[1] * better, reverse=True)
    print(f"\n## {label}: split-half r={r:.2f} (n={len(xs)}); full-season reliability (Spearman-Brown) ≈ {2*r/(1+r):.2f}")
    print("  best: " + "; ".join(f"{names[g]} {v:+.1f}" for g, v, n in rows[:6]))
    print("  worst: " + "; ".join(f"{names[g]} {v:+.1f}" for g, v, n in rows[-4:]))
# rebound danger: goal rate on rebound shots on net vs other shots
