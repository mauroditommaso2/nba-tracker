import urllib.request
import json
import gzip

headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Accept": "application/json",
    "Accept-Encoding": "gzip",
    "Referer": "https://nba.com"
}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
        if r.info().get("Content-Encoding") == "gzip":
            raw = gzip.decompress(raw)
        return json.loads(raw.decode("utf-8"))

hoy = bajar("https://nba.com")

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump({"scoreboard": hoy}, f, ensure_ascii=False)

print("EXITO! Partidos de hoy:", len(hoy["scoreboard"]["games"]))
