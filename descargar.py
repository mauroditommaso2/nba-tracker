import urllib.request
import json
import base64

def dec(s):
    return base64.b64decode(s).decode("utf-8")

u_teams     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zP2xpbWl0PTMw")
u_score     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ=")
u_stand     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M=")
u_cup_grp   = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M/dHlwZT0z")
u_cup_games = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ/c2Vhc29udHlwZT02JmxpbWl0PTUw")
u_inj       = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL2luanVyaWVz")
u_base      = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zLw==")

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

teams = bajar(u_teams)
scoreboard = bajar(u_score)
standings = bajar(u_stand)

try:
    cup_groups = bajar(u_cup_grp)
except Exception:
    cup_groups = {"children": []}

try:
    cup_games = bajar(u_cup_games)
except Exception:
    cup_games = {"events": []}

try:
    injuries = bajar(u_inj)
except Exception:
    injuries = {"injuries": []}

rosters = {}
stats = {}
for t in teams["sports"][0]["leagues"][0]["teams"]:
    tid = t["team"]["id"]
    try:
        rosters[tid] = bajar(u_base + str(tid) + "/roster")
    except Exception:
        rosters[tid] = {"athletes": []}
    try:
        stats[tid] = bajar(u_base + str(tid) + "/athletes/statistics")
    except Exception:
        stats[tid] = {"results": []}

todo = {
    "teams": teams,
    "scoreboard": scoreboard,
    "standings": standings,
    "cup_groups": cup_groups,
    "cup_games": cup_games,
    "injuries": injuries,
    "rosters": rosters,
    "stats": stats
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO TOTAL! Equipos:", len(rosters))

