"""Repeatability of save-level stats from the NHL play-by-play: rebounds, freezes, first shot, cold shots,
after a goal, goalie giveaways. Each is split by odd and even games (split-half r) and compared with save %.
Also writes goalie_counts.json for puckplay.py.

Usage: python3 -I analyze.py data/pbp
"""
import json, os, sys, math, collections, statistics as st
pbp_dir = sys.argv[1]
ATTEMPTS = {"shot-on-goal", "goal", "missed-shot", "blocked-shot"}

def secs(p):
    m, s = p["timeInPeriod"].split(":"); return (p["periodDescriptor"]["number"] - 1) * 1200 + int(m) * 60 + int(s)

# per goalie, per game parity (0/1): counters
G = collections.defaultdict(lambda: collections.defaultdict(lambda: [collections.Counter(), collections.Counter()]))
names = {}
goalie_ids = set()
league = collections.Counter()
games_done = 0

def add(gid, goalie, key, n=1):
    G[goalie][key][gid % 2][0] += 0  # ensure
    G[goalie]["_"][gid % 2][key] += n

for f in sorted(os.listdir(pbp_dir)):
    try: d = json.load(open(os.path.join(pbp_dir, f)))
    except Exception: continue
    if d.get("gameType") != 2 or d.get("gameState") not in ("OFF", "FINAL"): continue
    gid = d["id"]; games_done += 1
    gset = set()
    for r in d["rosterSpots"]:
        if r["positionCode"] == "G":
            gset.add(r["playerId"]); names[r["playerId"]] = f'{r["firstName"]["default"]} {r["lastName"]["default"]}'
    goalie_ids |= gset
    plays = sorted((p for p in d["plays"] if p["periodDescriptor"].get("periodType") != "SO"), key=lambda p: p["sortOrder"])
    team_of = {r["playerId"]: r["teamId"] for r in d["rosterSpots"]}
    last_shot_faced_t = {}   # goalie -> time of last SOG faced
    first_faced = set()
    since_goal = {}          # goalie -> shots faced since last goal allowed (count down)
    for i, p in enumerate(plays):
        t = p["typeDescKey"]; det = p.get("details", {})
        if t in ("shot-on-goal", "goal"):
            g = det.get("goalieInNetId")
            if not g: continue
            goal = t == "goal"
            T = secs(p)
            c = G[g]["_"][gid % 2]
            c["shots"] += 1; c["goals"] += goal
            # first shot of the game for this goalie
            if g not in first_faced:
                first_faced.add(g)
                if p["periodDescriptor"]["number"] == 1:
                    c["first_shots"] += 1; c["first_goals"] += goal
            # cold shot: 6+ minutes of game time since last shot faced (same goalie, has faced one before)
            if g in last_shot_faced_t and T - last_shot_faced_t[g] >= 360:
                c["cold_shots"] += 1; c["cold_goals"] += goal
            last_shot_faced_t[g] = T
            # after a goal: next 3 shots
            if since_goal.get(g, 0) > 0:
                c["post_goal_shots"] += 1; c["post_goal_goals"] += goal; since_goal[g] -= 1
            if goal: since_goal[g] = 3
            if not goal:
                c["saves"] += 1
                shooter_team = det.get("eventOwnerTeamId")
                # look at what happens next in the same period
                nxt = None
                for q in plays[i + 1:i + 6]:
                    if q["typeDescKey"] in ("period-end", "game-end"): break
                    if q["typeDescKey"] in ("delayed-penalty",): continue
                    nxt = q; break
                if nxt is not None and nxt["periodDescriptor"]["number"] == p["periodDescriptor"]["number"]:
                    dt = secs(nxt) - T
                    nd = nxt.get("details", {})
                    if nxt["typeDescKey"] in ATTEMPTS and nd.get("eventOwnerTeamId") == shooter_team and dt <= 3:
                        c["rebounds"] += 1
                        if nxt["typeDescKey"] in ("shot-on-goal", "goal"): c["rebounds_on_net"] += 1
                        if nxt["typeDescKey"] == "goal": c["rebound_goals"] += 1
                    elif nxt["typeDescKey"] == "stoppage" and nd.get("reason") == "goalie-stopped-after-sog":
                        c["freezes"] += 1
        elif t in ("giveaway", "takeaway"):
            pid = det.get("playerId")
            if pid in gset:
                c = G[pid]["_"][gid % 2]; c[t + "s"] += 1
                if t == "giveaway":
                    # opponent attempt within 10s
                    T = secs(p); opp = det.get("eventOwnerTeamId")
                    for q in plays[i + 1:i + 8]:
                        if q["periodDescriptor"]["number"] != p["periodDescriptor"]["number"] or secs(q) - T > 10: break
                        if q["typeDescKey"] in ATTEMPTS and q.get("details", {}).get("eventOwnerTeamId") != team_of.get(pid):
                            c["giveaway_shots"] += 1
                            if q["typeDescKey"] == "goal": c["giveaway_goals"] += 1
                            break
        elif t == "stoppage" and det.get("reason") in ("icing",):
            pass
    # games played per goalie
    for g in gset:
        if g in first_faced: G[g]["_"][gid % 2]["games"] += 1

def tot(g, k): return G[g]["_"][0][k] + G[g]["_"][1][k]
def half(g, k, h): return G[g]["_"][h][k]

def pearson(xs, ys):
    if len(xs) < 5: return float("nan")
    mx, my = st.mean(xs), st.mean(ys)
    sx = math.sqrt(sum((x - mx) ** 2 for x in xs)); sy = math.sqrt(sum((y - my) ** 2 for y in ys))
    return sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sx * sy) if sx and sy else float("nan")

def metric(label, num, den, min_den, higher_better=True, fmt="{:.1%}", top=6):
    rows = [(g, tot(g, num), tot(g, den)) for g in G if tot(g, den) >= min_den]
    lg_n = sum(tot(g, num) for g in G); lg_d = sum(tot(g, den) for g in G)
    p = lg_n / lg_d if lg_d else 0
    rates = [n / d for _, n, d in rows]
    # spread: observed variance vs binomial noise
    obs_var = st.pvariance(rates) if len(rates) > 1 else 0
    noise_var = st.mean([p * (1 - p) / d for _, _, d in rows]) if rows else 0
    signal = max(0.0, 1 - noise_var / obs_var) if obs_var else 0
    # split half
    xs, ys = [], []
    for g, _, _ in rows:
        d0, d1 = half(g, den, 0), half(g, den, 1)
        if d0 >= min_den / 3 and d1 >= min_den / 3:
            xs.append(half(g, num, 0) / d0); ys.append(half(g, num, 1) / d1)
    r = pearson(xs, ys)
    print(f"\n## {label}: league {fmt.format(p)} ({lg_n}/{lg_d}); {len(rows)} goalies with {min_den}+; "
          f"spread {fmt.format(min(rates)) if rates else '-'}–{fmt.format(max(rates)) if rates else '-'}; "
          f"real-signal share {signal:.0%}; split-half r={r:.2f} (n={len(xs)})")
    ranked = sorted(rows, key=lambda x: x[1] / x[2], reverse=higher_better)
    print("  best: " + "; ".join(f"{names.get(g, g)} {fmt.format(n/d)} ({n}/{d})" for g, n, d in ranked[:top]))
    print("  worst: " + "; ".join(f"{names.get(g, g)} {fmt.format(n/d)} ({n}/{d})" for g, n, d in ranked[-3:]))

print(f"games analysed: {games_done}")
# save% benchmark: save rate
for g in G:
    for h in (0, 1): G[g]["_"][h]["saves_all"] = G[g]["_"][h]["shots"] - G[g]["_"][h]["goals"]
metric("Benchmark: save %", "saves_all", "shots", 300, True, "{:.3f}")
metric("Rebounds allowed per save (attempt by same team ≤3s)", "rebounds", "saves", 250, False)
metric("Rebounds on net per save", "rebounds_on_net", "saves", 250, False)
metric("Freezes per save (goalie-stopped-after-sog)", "freezes", "saves", 250, True)
metric("First shot of the game saved (1st period)", "first_goals", "first_shots", 8, False)
metric("Cold shot (6+ min since last shot) goal rate", "cold_goals", "cold_shots", 25, False)
metric("Goal rate on 3 shots after allowing a goal", "post_goal_goals", "post_goal_shots", 25, False)
metric("Overall goal rate (compare)", "goals", "shots", 300, False)
# puck playing
rows = [(g, tot(g, "giveaways"), tot(g, "takeaways"), tot(g, "games"), tot(g, "giveaway_shots"), tot(g, "giveaway_goals")) for g in G if tot(g, "games") >= 8]
print(f"\n## Goalie puck plays: {sum(r[1] for r in rows)} giveaways, {sum(r[2] for r in rows)} takeaways by {len(rows)} goalies (8+ GP); "
      f"opponent attempt within 10s of a goalie giveaway: {sum(r[4] for r in rows)}, goals: {sum(r[5] for r in rows)}")
rows.sort(key=lambda r: (r[1] + r[2]) / r[3], reverse=True)
print("  most per game: " + "; ".join(f"{names.get(g,g)} {(gv+tk)/gp:.2f} (GV {gv}, TK {tk}, GP {gp})" for g, gv, tk, gp, _, _ in rows[:8]))
print("  fewest: " + "; ".join(f"{names.get(g,g)} {(gv+tk)/gp:.2f}" for g, gv, tk, gp, _, _ in rows[-5:]))
xs=[]; ys=[]
for g, *_ in rows:
    a0=half(g,"games",0); a1=half(g,"games",1)
    if a0>=4 and a1>=4: xs.append((half(g,"giveaways",0)+half(g,"takeaways",0))/a0); ys.append((half(g,"giveaways",1)+half(g,"takeaways",1))/a1)
print(f"  puck plays per game split-half r={pearson(xs,ys):.2f} (n={len(xs)})")
json.dump({str(g): {k: tot(g, k) for k in G[g]["_"][0].keys() | G[g]["_"][1].keys()} | {"name": names.get(g)} for g in G}, open("goalie_counts.json", "w"))
