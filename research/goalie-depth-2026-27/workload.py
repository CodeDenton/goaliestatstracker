"""GSAx per 100 shots by shot volume, in-game rhythm, rest days and recent workload, with 95% margins.

Usage: python3 -I workload.py data/games
"""
import json, os, sys, math, collections, datetime
src = sys.argv[1]
games = []
for f in sorted(os.listdir(src)):
    try: d = json.load(open(os.path.join(src, f)))
    except Exception: continue
    games.append(d)
def secs(s): m, x = s["timeInPeriod"].split(":"); return (s["period"] - 1) * 1200 + int(m) * 60 + int(x)
allshots = [s for d in games for s in d["shots"] if s.get("xg") is not None]
SCALE = sum(s["goal"] for s in allshots) / sum(s["xg"] for s in allshots)
print(f"{len(games)} games, {len(allshots)} shots with xG, scale {SCALE:.3f}")

class Bin:
    def __init__(s): s.n = 0; s.goals = 0; s.exp = 0.0; s.var = 0.0; s.units = set()
    def add(s, shot, unit=None):
        p = min(0.99, shot["xg"] * SCALE); s.n += 1; s.goals += shot["goal"]; s.exp += p; s.var += p * (1 - p)
        if unit is not None: s.units.add(unit)
    def row(s, label):
        if s.n == 0: return f"  {label:<26} -"
        g = 100 * (s.exp - s.goals) / s.n; ci = 196 * math.sqrt(s.var) / s.n
        sv = 1 - s.goals / s.n
        u = f", {len(s.units)} games" if s.units else ""
        return f"  {label:<26} GSAx/100 shots {g:+.2f} ± {ci:.2f}   sv% {sv:.3f}   xG/shot {s.exp/s.n:.3f}   ({s.n} shots{u})"

def report(title, bins, order):
    print(f"\n## {title}")
    for k in order: print(bins[k].row(k))

# per game, per goalie
starts = []  # (date, goalie, gameId, shots list, full_game)
for d in games:
    g = d["game"]; date = datetime.date.fromisoformat(g["gameDate"])
    for side in ("away", "home"):
        goalies = g[side]["goalies"]
        for gl in goalies:
            sh = sorted((s for s in d["shots"] if s["goalieId"] == gl["goalieId"] and s.get("xg") is not None), key=secs)
            starts.append(dict(date=date, goalie=gl["goalieId"], name=gl["name"], game=g["gameId"], shots=sh,
                               starter=gl.get("starter"), full=len(goalies) == 1))

# A. total shots faced in a complete game
A = collections.defaultdict(Bin)
def vol(n): return "<20" if n < 20 else "20-24" if n < 25 else "25-29" if n < 30 else "30-34" if n < 35 else "35-39" if n < 40 else "40+"
for s in starts:
    if not s["full"]: continue
    for shot in s["shots"]: A[vol(len(s["shots"]))].add(shot, s["game"])
report("A. Shots faced in the game (goalie played the whole game)", A, ["<20", "20-24", "25-29", "30-34", "35-39", "40+"])

# B. rhythm inside a game: shots faced in the previous 10 minutes
B = collections.defaultdict(Bin); C = collections.defaultdict(Bin)
def busy(n): return "0 (quiet)" if n == 0 else "1-2" if n <= 2 else "3-4" if n <= 4 else "5-7" if n <= 7 else "8+ (busy)"
def nth(i): return "shots 1-5" if i < 5 else "shots 6-10" if i < 10 else "shots 11-20" if i < 20 else "shots 21-30" if i < 30 else "shots 31+"
for s in starts:
    times = [secs(x) for x in s["shots"]]
    for i, shot in enumerate(s["shots"]):
        recent = sum(1 for t in times[:i] if times[i] - t <= 600)
        if times[i] >= 600: B[busy(recent)].add(shot)   # skip the first 10 minutes, where everyone starts at 0
        C[nth(i)].add(shot)
report("B. Shots this goalie faced in the previous 10 minutes (after the first 10 minutes of a game)", B, ["0 (quiet)", "1-2", "3-4", "5-7", "8+ (busy)"])
report("C. Which shot of his game it was", C, ["shots 1-5", "shots 6-10", "shots 11-20", "shots 21-30", "shots 31+"])

# D. rest and workload before a start
by_goalie = collections.defaultdict(list)
for s in starts:
    if s["shots"]: by_goalie[s["goalie"]].append(s)
D = collections.defaultdict(Bin); E = collections.defaultdict(Bin); F = collections.defaultdict(Bin)
for g, lst in by_goalie.items():
    lst.sort(key=lambda s: s["date"])
    for i, s in enumerate(lst):
        if not s["starter"] or i == 0: continue
        prev = lst[i - 1]; rest = (s["date"] - prev["date"]).days - 1
        rk = "back-to-back" if rest == 0 else "1 day rest" if rest == 1 else "2 days rest" if rest == 2 else "3+ days rest"
        week = sum(1 for p in lst[:i] if (s["date"] - p["date"]).days <= 7)
        wk = "0-1 games in last 7 days" if week <= 1 else "2 games in last 7 days" if week == 2 else "3+ games in last 7 days"
        ps = len(prev["shots"]); pk = "previous game <25 shots" if ps < 25 else "previous game 25-34" if ps < 35 else "previous game 35+ shots"
        if rest > 10: continue
        for shot in s["shots"]:
            D[rk].add(shot, s["game"]); E[wk].add(shot, s["game"]); F[pk].add(shot, s["game"])
report("D. Rest before a start", D, ["back-to-back", "1 day rest", "2 days rest", "3+ days rest"])
report("E. Games played in the 7 days before a start", E, ["0-1 games in last 7 days", "2 games in last 7 days", "3+ games in last 7 days"])
report("F. Previous game's shot total", F, ["previous game <25 shots", "previous game 25-34", "previous game 35+ shots"])
