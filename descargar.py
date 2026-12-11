import urllib.request
import json
import base64
import re
from datetime import datetime, timedelta, timezone

def dec(s):
    return base64.b64decode(s).decode("utf-8")

u_teams = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zP2xpbWl0PTMw")
u_score = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ=")
u_stand = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M=")
u_inj   = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL2luanVyaWVz")
u_base  = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zLw==")
u_sum   = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3N1bW1hcnk/ZXZlbnQ9")
u_pstat = dec("aHR0cHM6Ly9zaXRlLndlYi5hcGkuZXNwbi5jb20vYXBpcy9jb21tb24vdjMvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3N0YXRpc3RpY3MvYnlhdGhsZXRlP2lzcXVhbGlmaWVkPWZhbHNlJmxpbWl0PTYwMA==")
u_roto  = dec("aHR0cHM6Ly93d3cucm90b3dpcmUuY29tL2Jhc2tldGJhbGwvbmJhLWxpbmV1cHMucGhw")
u_post  = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ/c2Vhc29udHlwZT0zJmxpbWl0PTEwMA==")

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))

def bajar_rotowire():
    res_roto = {}
    try:
        req = urllib.request.Request(u_roto, headers=headers)
        with urllib.request.urlopen(req, timeout=25) as r:
            html = r.read().decode("utf-8", errors="ignore")
        bloques = re.findall(r'<div class="lineup__box">(.*?)</div>\s*</div>\s*</div>', html, re.S)
        for b in bloques:
            abbrs = re.findall(r'<div class="lineup__abbr">([A-Z]{2,4})</div>', b)
            listas = re.findall(r'<ul class="lineup__list is-(?:visit|home)">(.*?)</ul>', b, re.S)
            for i, ul in enumerate(listas):
                if i >= len(abbrs):
                    break
                ab = abbrs[i]
                conf = "Confirmed" if "is-confirmed" in ul else "Expected"
                jugadores = re.findall(r'<a[^>]+title="([^"]+)"', ul)[:5]
                if len(jugadores) == 5:
                    res_roto[ab] = {"status": conf, "players": jugadores}
    except Exception:
        pass
    return res_roto

teams = bajar(u_teams)
scoreboard = bajar(u_score)
standings = bajar(u_stand)
rotowire_data = bajar_rotowire()

try:
    injuries = bajar(u_inj)
except Exception:
    injuries = {"injuries": []}

try:
    player_stats = bajar(u_pstat)
except Exception:
    player_stats = {"athletes": []}

try:
    postseason = bajar(u_post)
except Exception:
    postseason = {"events": []}

rosters = {}
cup_dict = {}
week_dict = {}
boxscores = {}

ahora = datetime.now(timezone.utc)
limite_pasado = ahora - timedelta(days=3)
limite_futuro = ahora + timedelta(days=4)

# Descargar planteles, partidos de copa y partidos de la semana de cada equipo
for t in teams["sports"][0]["leagues"][0]["teams"]:
    tid = t["team"]["id"]
    try:
        rosters[tid] = bajar(u_base + str(tid) + "/roster")
    except Exception:
        rosters[tid] = {"athletes": []}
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

# Conservar cuotas pre-partido y descargar boxscores + winprobability
prev_boxscores = {}
try:
    with open("nba_data.json", "r", encoding="utf-8") as f_old:
        prev_boxscores = json.load(f_old).get("boxscores", {})
except Exception:
    pass

ids_hoy = {s_ev["id"] for s_ev in scoreboard.get("events", [])}
for eid, ev in week_dict.items():
    st = ev.get("competitions", [{}])[0].get("status", {}).get("type", {}).get("state", "pre")
    if st != "pre" or eid in ids_hoy:
        try:
            res_sum = bajar(u_sum + str(eid))
            boxscores[eid] = res_sum.get("boxscore", {})
            pc_actual = res_sum.get("pickcenter", [])
            pc_previo = prev_boxscores.get(eid, {}).get("pickcenter", [])
            boxscores[eid]["pickcenter"] = pc_previo if (st != "pre" and pc_previo) else pc_actual
            boxscores[eid]["winprobability"] = res_sum.get("winprobability", [])
        except Exception:
            pass

todo = {
    "updated_at": ahora.isoformat(),
    "teams": teams,
    "scoreboard": scoreboard,
    "week_games": {"events": list(week_dict.values())},
    "standings": standings,
    "cup_games": {"events": list(cup_dict.values())},
    "postseason": postseason,
    "injuries": injuries,
    "rosters": rosters,
    "player_stats": player_stats,
    "boxscores": boxscores,
    "rotowire": rotowire_data
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO! Planteles:", len(rosters), "| Boxscores:", len(boxscores), "| RotoWire:", len(rotowire_data))
