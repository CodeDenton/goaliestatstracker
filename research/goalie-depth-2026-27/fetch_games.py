"""Download CreaseVision's stored games (goalie lines with GSAx, and every shot with xG) for the same games.

Usage: python3 -I fetch_games.py https://creasevision-api.onrender.com 20262027 625 data/games
"""
import os, sys, time, urllib.request
api, season, count, out = sys.argv[1].rstrip("/"), sys.argv[2], int(sys.argv[3]), sys.argv[4]
os.makedirs(out, exist_ok=True)
for n in range(1, count + 1):
    gid = f"{season[:4]}02{n:04d}"
    dest = os.path.join(out, gid + ".json")
    if os.path.exists(dest): continue
    try:
        open(dest, "wb").write(urllib.request.urlopen(f"{api}/api/games/{gid}", timeout=60).read())
    except Exception as e:
        print("skipped", gid, e)
    time.sleep(0.2)
