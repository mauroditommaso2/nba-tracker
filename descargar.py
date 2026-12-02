import urllib.request
import json

dominio = "://thesportsdb.com"
ruta = "/api/v1/json/3/"

def bajar(endpoint):
    url = "https://" + dominio + ruta + endpoint
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

eq_raw = bajar("search_all_teams.php?l=NBA")
equipos = eq_raw.get("teams") or []

pasados = bajar("eventspastleague.php?id=4387").get("events") or []
proximos = bajar("eventsnextleague.php?id=4387").get("events") or []

rosters = {}
for eq in equipos:
    tid = eq["idTeam"]
    try:
        jug = bajar("lookup_all_players.php?id=" + str(tid))
        rosters[tid] = jug.get("player") or []
    except Exception:
        rosters[tid] = []

todo = {
    "teams": equipos,
    "past": pasados,
    "next": proximos,
    "rosters": rosters
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO! Equipos:", len(equipos), "Partidos:", len(pasados) + len(proximos))

