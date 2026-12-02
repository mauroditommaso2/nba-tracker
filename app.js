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
function cargarCopa() {
    const cont = document.getElementById('copaContainer');
    cont.innerHTML = '';
    const conferencias = db.cup?.children || [];

    if (!conferencias.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">Aún no hay tablas de grupos disponibles para la NBA Cup.</p>';
        return;
    }

    conferencias.forEach(conf => {
        const grupos = conf.children || [conf];
        grupos.forEach(grupo => {
            const entries = grupo.standings?.entries || [];
            if (!entries.length) return;

            const ordenada = [...entries].sort((a, b) => {
                const pctA = a.stats.find(s => s.name === 'winPercent')?.value || 0;
                const pctB = b.stats.find(s => s.name === 'winPercent')?.value || 0;
                return pctB - pctA;
            });

            let filas = '';
            ordenada.forEach((item, i) => {
                const g = item.stats.find(s => s.name === 'wins')?.value || 0;
                const p = item.stats.find(s => s.name === 'losses')?.value || 0;
                const diff = item.stats.find(s => s.name === 'differential')?.displayValue || '-';
                filas += `<tr><td>${i + 1}. <strong>${item.team.displayName}</strong></td><td>${g} - ${p}</td><td style="color:#94a3b8;">${diff}</td></tr>`;
            });

            cont.innerHTML += `
                <div class="copa-card">
                    <div class="copa-titulo">${grupo.name || conf.name}</div>
                    <table>
                        <thead><tr><th>Equipo</th><th>G-P</th><th>Dif</th></tr></thead>
                        <tbody>${filas}</tbody>
                    </table>
                </div>
            `;
        });
    });
}

iniciarApp();

