import urllib.request
import json
import base64
from datetime import datetime

def dec(s):
    return base64.b64decode(s).decode("utf-8")

# Calcular rango de fechas de Copa (Octubre a Diciembre de la temporada actual)
hoy = datetime.now()
anio = hoy.year if hoy.month >= 9 else hoy.year - 1
rango_copa = f"&dates={anio}1020-{anio}1225&limit=500"

u_teams     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zP2xpbWl0PTMw")
u_score     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ=")
u_stand     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M=")
u_cup_base  = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ/c2Vhc29udHlwZT0y")
u_inj       = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL2luanVyaWVz")
u_base      = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zLw==")

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))

teams = bajar(u_teams)
scoreboard = bajar(u_score)
standings = bajar(u_stand)

# Descargar todos los partidos de Oct-Dic y quedarse solo con los de NBA Cup
try:
    todos_mes = bajar(u_cup_base + rango_copa)
    eventos_copa = []
    for ev in todos_mes.get("events", []):
        notas = json.dumps(ev.get("competitions", [{}])[0].get("notes", [])).lower()
        if "cup" in notas or ev.get("season", {}).get("type") == 6:
            eventos_copa.append(ev)
    cup_games = {"events": eventos_copa}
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
    "cup_games": cup_games,
    "injuries": injuries,
    "rosters": rosters,
    "stats": stats
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO! Partidos Copa filtrados:", len(cup_games["events"]))

