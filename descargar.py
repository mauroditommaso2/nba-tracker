from curl_cffi import requests
import json

def bajar(url):
    r = requests.get(url, impersonate="chrome120", timeout=20)
    r.raise_for_status()
    return r.json()

base = "https://espn.com"
teams = bajar(base + "/teams?limit=30")
scoreboard = bajar(base + "/scoreboard")
standings = bajar("https://espn.com")

rosters = {}
for t in teams["sports"][0]["leagues"][0]["teams"]:
    tid = t["team"]["id"]
    try:
        rosters[tid] = bajar(f"{base}/teams/{tid}/roster")
    except Exception:
        rosters[tid] = {"athletes": []}

todo = {
    "teams": teams,
    "scoreboard": scoreboard,
    "standings": standings,
    "rosters": rosters
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO TOTAL! Equipos descargados:", len(rosters))
