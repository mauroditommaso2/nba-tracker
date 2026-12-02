import urllib.request
import json

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))

teams = bajar("https://espn.com")
scoreboard = bajar("https://espn.com")
standings = bajar("https://espn.com")

rosters = {}
for t in teams["sports"][0]["leagues"][0]["teams"]:
    tid = t["team"]["id"]
    try:
        rosters[tid] = bajar(f"https://espn.com{tid}/roster")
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

print("Descarga exitosa! Equipos:", len(rosters))
