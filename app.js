let listaEquipos = [];

function cambiarSolapa(nombre, boton) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + nombre).classList.add('active');
    boton.classList.add('active');
}

async function iniciarApp() {
    const cacheBuster = '?t=' + Date.now();
    try {
        const res = await fetch('teams.json' + cacheBuster);
        const data = await res.json();
        listaEquipos = data.sports[0].leagues[0].teams.map(t => t.team).sort((a, b) => a.displayName.localeCompare(b.displayName));

        const selector = document.getElementById('teamSelector');
        selector.innerHTML = '';
        listaEquipos.forEach((eq, i) => {
            selector.innerHTML += `<option value="${i}">${eq.displayName}</option>`;
        });

        cargarEquipo();
        cargarPartidos(cacheBuster);
        cargarPosiciones(cacheBuster);
    } catch (e) {
        document.getElementById('nombreEquipo').textContent = "Error leyendo JSON: " + e.message;
    }
}

function cargarEquipo() {
    const idx = document.getElementById('teamSelector').value;
    const eq = listaEquipos[idx];
    if (!eq) return;

    document.getElementById('nombreEquipo').textContent = eq.displayName;
    document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');
    document.getElementById('recordEquipo').textContent = `Abreviatura: ${eq.abbreviation} | Sede: ${eq.location}`;
    document.getElementById('proximoPartido').textContent = `Datos sincronizados por NBA Bot`;

    document.getElementById('quintetoContainer').innerHTML = `<div class="jugador-card" style="grid-column: 1 / -1; border-top-color:#${eq.color || '3b82f6'}"><div class="jugador-nombre">Equipo cargado correctamente desde teams.json</div><div class="stats-mini">En el siguiente paso agregamos el descargador de planteles y lesiones al robot.</div></div>`;
    document.getElementById('tablaStats').innerHTML = '';
    document.getElementById('listaLesionados').innerHTML = '<div style="color:#64748b; font-size:0.85rem;">Listo para conectar roster.json</div>';
    document.getElementById('listaEnDuda').innerHTML = '<div style="color:#64748b; font-size:0.85rem;">Listo para conectar roster.json</div>';
}

async function cargarPartidos(cb) {
    const cont = document.getElementById('partidosContainer');
    try {
        const res = await fetch('scoreboard.json' + cb);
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
    } catch (e) {
        cont.innerHTML = "Error partidos: " + e.message;
    }
}

async function cargarPosiciones(cb) {
    try {
        const res = await fetch('standings.json' + cb);
        const data = await res.json();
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
        llenarTabla(data.children[0].standings.entries, 'tablaEste');
        llenarTabla(data.children[1].standings.entries, 'tablaOeste');
    } catch (e) {
        console.error(e);
    }
}

iniciarApp();


iniciarApp();
