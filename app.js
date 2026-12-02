let db = null;
let listaEquipos = [];

function cambiarSolapa(nombre, boton) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + nombre).classList.add('active');
    boton.classList.add('active');
}

async function iniciarApp() {
    try {
        const res = await fetch('nba_data.json?t=' + Date.now());
        db = await res.json();

        listaEquipos = db.teams.sports[0].leagues[0].teams.map(t => t.team).sort((a, b) => a.displayName.localeCompare(b.displayName));

        const selector = document.getElementById('teamSelector');
        selector.innerHTML = '';
        listaEquipos.forEach(eq => {
            selector.innerHTML += `<option value="${eq.id}">${eq.displayName}</option>`;
        });

        cargarEquipo();
        cargarPartidos();
        cargarPosiciones();
        cargarCopa();
    } catch (e) {
        document.getElementById('nombreEquipo').textContent = "Error: " + e.message;
    }
}

function cargarEquipo() {
    const teamId = document.getElementById('teamSelector').value;
    const eq = listaEquipos.find(e => e.id === teamId);
    if (!eq || !db) return;

    document.getElementById('nombreEquipo').textContent = eq.displayName;
    document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');
    document.getElementById('recordEquipo').textContent = `Abreviatura: ${eq.abbreviation} | Sede: ${eq.location}`;
    document.getElementById('proximoPartido').textContent = `Sincronizado en vivo`;

    // 1. Buscar lesionados reales del equipo
    let lesionados = [], enDuda = [], nombresFuera = new Set();
    const grupoLesion = (db.injuries?.injuries || []).find(g => g.id === teamId || g.displayName === eq.displayName);
    (grupoLesion?.injuries || []).forEach(inj => {
        const nom = inj.athlete?.displayName || 'Jugador';
        const st = inj.status || 'Out';
        if (st.toLowerCase().includes('out')) {
            lesionados.push({ nombre: nom, detalle: st });
            nombresFuera.add(nom);
        } else {
            enDuda.push({ nombre: nom, detalle: st });
        }
    });

    // 2. Cruzar plantel con estadísticas reales (PTS, REB, AST, %TC)
    const rosterData = db.rosters[teamId] || { athletes: [] };
    const statsData = db.stats?.[teamId]?.results || [];
    let jugadores = [];

    (rosterData.athletes || []).forEach(p => {
        const stObj = statsData.find(r => r.athlete?.id === p.id);
        const cats = stObj?.statistics?.splits?.categories || [];
        const off = cats.find(c => c.name === 'offensive')?.stats || [];
        const gen = cats.find(c => c.name === 'general')?.stats || [];

        const pts = parseFloat(off.find(s => s.name === 'avgPoints')?.value || 0);
        const reb = parseFloat(gen.find(s => s.name === 'avgRebounds')?.value || 0);
        const ast = parseFloat(off.find(s => s.name === 'avgAssists')?.value || 0);
        const fg = parseFloat(off.find(s => s.name === 'fieldGoalPct')?.value || 0);

        jugadores.push({
            nombre: p.displayName,
            pos: p.position?.abbreviation || '-',
            pts: pts.toFixed(1),
            reb: reb.toFixed(1),
            ast: ast.toFixed(1),
            fg: fg.toFixed(1),
            ptsNum: pts,
            fuera: nombresFuera.has(p.displayName)
        });
    });

    // Ordenar de mayor a menor anotador para proyectar el quinteto titular sano
    jugadores.sort((a, b) => b.ptsNum - a.ptsNum);
    const quinteto = jugadores.filter(j => !j.fuera).slice(0, 5);

    const qDiv = document.getElementById('quintetoContainer');
    const tBody = document.getElementById('tablaStats');
    qDiv.innerHTML = ''; tBody.innerHTML = '';

    quinteto.forEach(j => {
        qDiv.innerHTML += `<div class="jugador-card" style="border-top-color:#${eq.color || '3b82f6'}"><div class="posicion">${j.pos}</div><div class="jugador-nombre">${j.nombre}</div><div class="stats-mini">${j.pts} PTS | ${j.reb} REB | ${j.ast} AST</div></div>`;
    });

    jugadores.forEach(j => {
        tBody.innerHTML += `<tr><td><strong>${j.nombre}</strong></td><td>${j.pos}</td><td>${j.pts}</td><td>${j.reb}</td><td>${j.ast}</td><td>${j.fg}%</td></tr>`;
    });

    document.getElementById('listaLesionados').innerHTML = lesionados.length ? lesionados.map(l => `<div class="lesion-item"><span>${l.nombre}</span><span class="tag-out">${l.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin bajas confirmadas</div>';
    document.getElementById('listaEnDuda').innerHTML = enDuda.length ? enDuda.map(d => `<div class="lesion-item"><span>${d.nombre}</span><span class="tag-gtd">${d.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin jugadores en duda</div>';
}

function cargarPartidos() {
    const cont = document.getElementById('partidosContainer');
    cont.innerHTML = '';
    (db.scoreboard.events || []).forEach(ev => {
        const comp = ev.competitions[0];
        const home = comp.competitors.find(c => c.homeAway === 'home');
        const away = comp.competitors.find(c => c.homeAway === 'away');
        const state = ev.status.type.state;
        const clase = state === 'in' ? 'estado-vivo' : (state === 'post' ? 'estado-fin' : 'estado-prox');
        const hora = new Date(ev.date).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        const textoEstado = state === 'pre' ? `PRÓXIMO - ${hora} hs` : ev.status.type.detail;

        cont.innerHTML += `<div class="partido-card"><div><div class="${clase}">${textoEstado}</div><div style="font-size:1.1rem; margin-top:5px;"><strong>${away.team.displayName}</strong> (${away.score}) @ <strong>${home.team.displayName}</strong> (${home.score})</div></div></div>`;
    });
}

function cargarPosiciones() {
    const llenarTabla = (lista, idTabla) => {
        const tbody = document.getElementById(idTabla);
        tbody.innerHTML = '';
        // Ordenar de mayor a menor porcentaje de victorias
        const ordenada = [...lista].sort((a, b) => {
            const pctA = a.stats.find(s => s.name === 'winPercent')?.value || 0;
            const pctB = b.stats.find(s => s.name === 'winPercent')?.value || 0;
            return pctB - pctA;
        });

        ordenada.forEach((item, idx) => {
            const g = item.stats.find(s => s.name === 'wins')?.value || 0;
            const p = item.stats.find(s => s.name === 'losses')?.value || 0;
            const pos = idx + 1;
            const zona = pos <= 6 ? '<span class="badge-playoff">Playoffs</span>' : (pos <= 10 ? '<span class="badge-playin">Play-In</span>' : '-');
            tbody.innerHTML += `<tr><td>${pos}</td><td><strong>${item.team.displayName}</strong></td><td>${g}</td><td>${p}</td><td>${zona}</td></tr>`;
        });
    };
    llenarTabla(db.standings.children[0].standings.entries, 'tablaEste');
    llenarTabla(db.standings.children[1].standings.entries, 'tablaOeste');
}
import urllib.request
import json
import base64

def dec(s):
    return base64.b64decode(s).decode("utf-8")

u_teams     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zP2xpbWl0PTMw")
u_score     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ=")
u_stand     = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M=")
u_cup_grp   = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3YyL3Nwb3J0cy9iYXNrZXRiYWxsL25iYS9zdGFuZGluZ3M/dHlwZT0z")
u_cup_games = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3Njb3JlYm9hcmQ/c2Vhc29udHlwZT02JmxpbWl0PTUw")
u_inj       = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL2luanVyaWVz")
u_base      = dec("aHR0cHM6Ly9zaXRlLmFwaS5lc3BuLmNvbS9hcGlzL3NpdGUvdjIvc3BvcnRzL2Jhc2tldGJhbGwvbmJhL3RlYW1zLw==")

headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def bajar(url):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

teams = bajar(u_teams)
scoreboard = bajar(u_score)
standings = bajar(u_stand)

try:
    cup_groups = bajar(u_cup_grp)
except Exception:
    cup_groups = {"children": []}

try:
    cup_games = bajar(u_cup_games)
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
    "cup_groups": cup_groups,
    "cup_games": cup_games,
    "injuries": injuries,
    "rosters": rosters,
    "stats": stats
}

with open("nba_data.json", "w", encoding="utf-8") as f:
    json.dump(todo, f, ensure_ascii=False)

print("EXITO TOTAL! Equipos:", len(rosters))



iniciarApp();

