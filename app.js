let listaEquipos = [];

function cambiarSolapa(nombre, boton) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + nombre).classList.add('active');
    boton.classList.add('active');
}

async function iniciarApp() {
    try {
        // 1. Cargar los 30 equipos reales
        const resTeams = await fetch('https://espn.com');
        const dataTeams = await resTeams.json();
        listaEquipos = dataTeams.sports[0].leagues[0].teams.map(t => t.team).sort((a, b) => a.displayName.localeCompare(b.displayName));

        const selector = document.getElementById('teamSelector');
        selector.innerHTML = '';
        listaEquipos.forEach(eq => {
            selector.innerHTML += `<option value="${eq.id}">${eq.displayName}</option>`;
        });

        cargarEquipo();
        cargarPartidos();
        cargarPosiciones();
    } catch (e) {
        document.getElementById('nombreEquipo').textContent = "Error de conexión con ESPN";
    }
}

async function cargarEquipo() {
    const teamId = document.getElementById('teamSelector').value;
    document.getElementById('nombreEquipo').textContent = "Cargando datos reales...";
    
    try {
        // Datos del equipo y próximo partido
        const resEq = await fetch(`https://espn.com{teamId}`);
        const dataEq = await resEq.json();
        const eq = dataEq.team;

        document.getElementById('nombreEquipo').textContent = eq.displayName;
        document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');
        const record = eq.record?.items?.[0]?.summary || '0-0';
        document.getElementById('recordEquipo').textContent = `Récord 2026-27: ${record}`;

        const prox = eq.nextEvent?.[0];
        if (prox) {
            const fecha = new Date(prox.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            document.getElementById('proximoPartido').textContent = `${prox.shortName} (${fecha} hs)`;
        } else {
            document.getElementById('proximoPartido').textContent = "Sin partidos próximos";
        }

        // Plantel, lesiones y estadísticas reales
        const resStats = await fetch(`https://espn.com{teamId}/athletes/statistics`);
        const dataStats = await resStats.json();
        
        const resRoster = await fetch(`https://espn.com{teamId}/roster`);
        const dataRoster = await resRoster.json();

        let lesionados = [], enDuda = [], jugadores = [];

        dataRoster.athletes.forEach(grupo => {
            grupo.items.forEach(p => {
                const st = p.injuries?.[0];
                if (st) {
                    const estado = st.status.toLowerCase();
                    if (estado.includes('out')) lesionados.push({ nombre: p.displayName, detalle: st.status });
                    else enDuda.push({ nombre: p.displayName, detalle: st.status });
                }
                
                // Buscar estadísticas del jugador
                const statObj = dataStats.results?.find(r => r.athlete.id === p.id);
                const cats = statObj?.statistics?.splits?.categories || [];
                const off = cats.find(c => c.name === 'offensive')?.stats || [];
                const gen = cats.find(c => c.name === 'general')?.stats || [];

                const pts = parseFloat(off.find(s => s.name === 'avgPoints')?.value || 0).toFixed(1);
                const reb = parseFloat(gen.find(s => s.name === 'avgRebounds')?.value || 0).toFixed(1);
                const ast = parseFloat(off.find(s => s.name === 'avgAssists')?.value || 0).toFixed(1);
                const fg = parseFloat(off.find(s => s.name === 'fieldGoalPct')?.value || 0).toFixed(1);

                jugadores.push({
                    nombre: p.displayName,
                    pos: p.position?.abbreviation || '-',
                    pts: parseFloat(pts), reb, ast, fg,
                    fuera: st && st.status.toLowerCase().includes('out')
                });
            });
        });

        // Ordenar por puntos para proyectar quinteto titular sano y tabla
        jugadores.sort((a, b) => b.pts - a.pts);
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

    } catch (err) {
        console.error(err);
    }
}

async function cargarPartidos() {
    const cont = document.getElementById('partidosContainer');
    cont.innerHTML = 'Cargando partidos reales...';
    const res = await fetch('https://espn.com');
    const data = await res.json();
    cont.innerHTML = '';

    data.events.forEach(ev => {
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

async function cargarPosiciones() {
    const res = await fetch('https://espn.com');
    const data = await res.json();
    const este = data.children[0].standings.entries;
    const oeste = data.children[1].standings.entries;

    const llenarTabla = (lista, idTabla) => {
        const tbody = document.getElementById(idTabla);
        tbody.innerHTML = '';
        lista.forEach((item, idx) => {
            const g = item.stats.find(s => s.name === 'wins')?.value || 0;
            const p = item.stats.find(s => s.name === 'losses')?.value || 0;
            const pos = idx + 1;
            const zona = pos <= 6 ? '<span class="badge-playoff">Playoffs</span>' : (pos <= 10 ? '<span class="badge-playin">Play-In</span>' : '-');
            tbody.innerHTML += `<tr><td>${pos}</td><td><strong>${item.team.displayName}</strong></td><td>${g}</td><td>${p}</td><td>${zona}</td></tr>`;
        });
    };

    llenarTabla(este, 'tablaEste');
    llenarTabla(oeste, 'tablaOeste');
    document.getElementById('copaContainer').innerHTML = `<div class="copa-card"><div class="copa-titulo">Fase Eliminatoria NBA Cup 2026</div><p style="color:#cbd5e1; font-size:0.9rem;">Los partidos de Copa se reflejan automáticamente en la solapa Partidos y suman para la tabla general.</p></div>`;
}

iniciarApp();
