import urllib.request
import json

headers = {
    "User-Agent": "Mozilla/5.0",
    "Referer": "https://nba.com"
}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

hoy = bajar("https://nba.com")

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump({"scoreboard": hoy}, f, ensure_ascii=False)

print("OK! Partidos descargados:", len(hoy["scoreboard"]["games"]))
