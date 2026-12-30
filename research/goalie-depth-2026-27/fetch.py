"""Download the NHL play-by-play for a run of regular-season games.

Usage: python3 -I fetch.py 20262027 625 data/pbp
Fetches games <season start year>02 0001 through <count>, one at a time with a short pause, and skips files
already downloaded. Keep downloaded files in their own folder, away from these scripts.
"""
import os, sys, time, urllib.request
season, count, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
os.makedirs(out, exist_ok=True)
for n in range(1, count + 1):
    gid = f"{season[:4]}02{n:04d}"
    dest = os.path.join(out, gid + ".json")
    if os.path.exists(dest) and os.path.getsize(dest) > 1000: continue
    for attempt in range(3):
        try:
            req = urllib.request.Request(f"https://api-web.nhle.com/v1/gamecenter/{gid}/play-by-play", headers={"User-Agent": "research-script"})
            open(dest, "wb").write(urllib.request.urlopen(req, timeout=20).read()); break
        except Exception:
            time.sleep(2)
    time.sleep(0.25)
print("done", len(os.listdir(out)))
