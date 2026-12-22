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
hist_dict = {}
boxscores = {}

ahora = datetime.now(timezone.utc)
limite_pasado = ahora - timedelta(days=3)
limite_futuro = ahora + timedelta(days=4)
limite_logs = ahora - timedelta(days=24)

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
            st = ev.get("competitions", [{}])[0].get("status", {}).get("type", {}).get("state", "pre")
            if st == "post" and limite_logs <= f_ev <= ahora:
                hist_dict[ev["id"]] = ev
    except Exception:
        pass

prev_boxscores = {}
prev_summaries = {}
try:
    with open("nba_data.json", "r", encoding="utf-8") as f_old:
        old_data = json.load(f_old)
        prev_boxscores = old_data.get("boxscores", {})
except Exception:
    pass

ids_hoy = {s_ev["id"] for s_ev in scoreboard.get("events", [])}
todos_eids = set(week_dict.keys()) | set(hist_dict.keys()) | ids_hoy
gamelogs = {}

for eid in sorted(todos_eids, key=lambda x: (hist_dict.get(x) or week_dict.get(x) or {}).get("date", "")):
    ev = week_dict.get(eid) or hist_dict.get(eid)
    st = ev.get("competitions", [{}])[0].get("status", {}).get("type", {}).get("state", "pre") if ev else "in"
    if st == "pre" and eid not in ids_hoy:
        continue
    try:
        res_sum = bajar(u_sum + str(eid))
        bs = res_sum.get("boxscore", {})
        if eid in week_dict or eid in ids_hoy:
            boxscores[eid] = bs
            pc_actual = res_sum.get("pickcenter", [])
            pc_previo = prev_boxscores.get(eid, {}).get("pickcenter", [])
            boxscores[eid]["pickcenter"] = pc_previo if (st != "pre" and pc_previo) else pc_actual
            boxscores[eid]["winprobability"] = res_sum.get("winprobability", [])

        # Extraer historial de ultimos 10 partidos por jugador si el juego termino
        if st == "post" and bs.get("players"):
            comp = ev["competitions"][0]
            fecha_ev = ev["date"]
            comps = comp.get("competitors", [])
            for eq_box in bs["players"]:
                tid_b = eq_box.get("team", {}).get("id")
                rival = next((c for c in comps if c.get("team", {}).get("id") != tid_b), {})
                propio = next((c for c in comps if c.get("team", {}).get("id") == tid_b), {})
                r_abbr = rival.get("team", {}).get("abbreviation", "RIV")
                r_logo = rival.get("team", {}).get("logo", "")
                es_local = propio.get("homeAway") == "home"

                sg = (eq_box.get("statistics") or [{}])[0]
                keys = sg.get("names", [])
                if "PTS" not in keys:
                    continue
                i_min = keys.index("MIN")
                i_pts = keys.index("PTS")
                i_reb = keys.index("REB")
                i_ast = keys.index("AST")
                i_3pt = keys.index("3PT")

                for ath in sg.get("athletes", []):
                    if ath.get("didNotPlay"):
                        continue
                    aid = ath.get("athlete", {}).get("id")
                    sts = ath.get("stats", [])
                    if not aid or len(sts) <= max(i_min, i_pts, i_reb, i_ast, i_3pt):
                        continue
                    tpm_val = int(sts[i_3pt].split("-")[0]) if "-" in str(sts[i_3pt]) else 0
                    gamelogs.setdefault(aid, []).append({
                        "d": fecha_ev,
                        "r": r_abbr,
                        "l": r_logo,
                        "h": es_local,
                        "min": sts[i_min],
                        "pts": int(sts[i_pts] or 0),
                        "reb": int(sts[i_reb] or 0),
                        "ast": int(sts[i_ast] or 0),
                        "tpm": tpm_val
                    })
    except Exception:
        pass

# Quedarse con los ultimos 10 partidos ordenados cronologicamente por jugador
for aid in gamelogs:
    gamelogs[aid] = sorted(gamelogs[aid], key=lambda x: x["d"])[-10:]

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
    "rotowire": rotowire_data,
    "gamelogs": gamelogs
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO! Jugadores con ultimos 10 juegos:", len(gamelogs))
