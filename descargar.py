import urllib.request
import json

def bajar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

# 1. Los 30 equipos reales de la NBA
eq_raw = bajar("https://thesportsdb.com")
equipos = eq_raw.get("teams") or []

# 2. Últimos 15 partidos jugados y próximos 15 partidos de la NBA (ID liga 4387)
pasados = bajar("https://thesportsdb.com").get("events") or []
proximos = bajar("https://thesportsdb.com").get("events") or []

# 3. Planteles de cada equipo
rosters = {}
for eq in equipos:
    tid = eq["idTeam"]
    try:
        jug = bajar(f"https://thesportsdb.com{tid}")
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
