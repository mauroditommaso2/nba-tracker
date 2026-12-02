import urllib.request
import json
import base64
from datetime import datetime, timedelta, timezone

def dec(s):
    return base64.b64decode(s).decode("utf-8")

u_teams = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zP2xpbWl0PTMw")
u_score = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ=")
u_stand = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M=")
u_inj   = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL2luanVyaWVz")
u_base  = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zLw==")

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

teams = bajar(u_teams)
scoreboard = bajar(u_score)
standings = bajar(u_stand)

try:
    injuries = bajar(u_inj)
except Exception:
    injuries = {"injuries": []}

rosters = {}
stats = {}
cup_dict = {}
week_dict = {}

ahora = datetime.now(timezone.utc)
limite_pasado = ahora - timedelta(days=3)
limite_futuro = ahora + timedelta(days=4)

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
    try:
        sch = bajar(u_base + str(tid) + "/schedule")
        for ev in sch.get("events", []):
            if "cup" in json.dumps(ev).lower():
                cup_dict[ev["id"]] = ev
            f_ev = datetime.fromisoformat(ev["date"].replace("Z", "+00:00"))
            if limite_pasado <= f_ev <= limite_futuro:
                week_dict[ev["id"]] = ev
    except Exception:
        pass

todo = {
    "teams": teams,
    "scoreboard": scoreboard,
    "week_games": {"events": list(week_dict.values())},
    "standings": standings,
    "cup_games": {"events": list(cup_dict.values())},
    "injuries": injuries,
    "rosters": rosters,
    "stats": stats
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO! Partidos semana:", len(week_dict))

