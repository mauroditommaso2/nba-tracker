let listaEquipos = [];

async function pedirESPN(url) {
    const proxys = [
        `https://corsproxy.io{encodeURIComponent(url)}`,
        `https://codetabs.com{encodeURIComponent(url)}`
    ];
    for (let p of proxys) {
        try {
            const res = await fetch(p);
            if (res.ok) return await res.json();
        } catch (e) {}
    }
    throw new Error("No se pudo conectar con los servidores de datos");
}

function cambiarSolapa(nombre, boton) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + nombre).classList.add('active');
    boton.classList.add('active');
}

async function iniciarApp() {
    try {
        const data = await pedirESPN('https://espn.com');
        listaEquipos = data.sports[0].leagues[0].teams.map(t => t.team).sort((a, b) => a.displayName.localeCompare(b.displayName));

        const selector = document.getElementById('teamSelector');
        selector.innerHTML = '';
        listaEquipos.forEach(eq => {
            selector.innerHTML += `<option value="${eq.id}">${eq.displayName}</option>`;
        });

        cargarEquipo();
        cargarPartidos();
        cargarPosiciones();
    } catch (e) {
        document.getElementById('nombreEquipo').textContent = "Error: " + e.message;
    }
}

async function cargarEquipo() {
    const teamId = document.getElementById('teamSelector').value;
    document.getElementById('nombreEquipo').textContent = "Cargando plantel...";
    
    try {
        const dataEq = await pedirESPN(`https://espn.com{teamId}`);
        const eq = dataEq.team;

        document.getElementById('nombreEquipo').textContent = eq.displayName;
        document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');
        document.getElementById('recordEquipo').textContent = `Récord 2026-27: ${eq.record?.items?.[0]?.summary || '0-0'}`;

        const prox = eq.nextEvent?.[0];
        if (prox) {
            const fecha = new Date(prox.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            document.getElementById('proximoPartido').textContent = `${prox.shortName} (${fecha} hs)`;
        } else {
            document.getElementById('proximoPartido').textContent = "Sin partidos próximos";
        }

        const dataRoster = await pedirESPN(`https://espn.com{teamId}/roster`);
        let lesionados = [], enDuda = [], jugadores = [];
        const listaJugadores = Array.isArray(dataRoster.athletes) ? dataRoster.athletes : [];

        listaJugadores.forEach(p => {
            const st = p.injuries?.[0];
            if (st) {
                if (st.status.toLowerCase().includes('out')) lesionados.push({ nombre: p.displayName, detalle: st.status });
                else enDuda.push({ nombre: p.displayName, detalle: st.status });
            }
            jugadores.push({
                nombre: p.displayName,
                pos: p.position?.abbreviation || '-',
                edad: p.age || '-',
                altura: p.displayHeight || '-',
                peso: p.displayWeight || '-',
                fuera: st && st.status.toLowerCase().includes('out')
            });
        });

        const quinteto = jugadores.filter(j => !j.fuera).slice(0, 5);
        const qDiv = document.getElementById('quintetoContainer');
        const tBody = document.getElementById('tablaStats');
        qDiv.innerHTML = ''; tBody.innerHTML = '';

        quinteto.forEach(j => {
            qDiv.innerHTML += `<div class="jugador-card" style="border-top-color:#${eq.color || '3b82f6'}"><div class="posicion">${j.pos}</div><div class="jugador-nombre">${j.nombre}</div><div class="stats-mini">${j.altura} | ${j.edad} años</div></div>`;
        });

        jugadores.forEach(j => {
            tBody.innerHTML += `<tr><td><strong>${j.nombre}</strong></td><td>${j.pos}</td><td>${j.altura}</td><td>${j.peso}</td><td>${j.edad}</td><td>${j.fuera ? 'Baja' : 'Activo'}</td></tr>`;
        });

        document.getElementById('listaLesionados').innerHTML = lesionados.length ? lesionados.map(l => `<div class="lesion-item"><span>${l.nombre}</span><span class="tag-out">${l.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin bajas confirmadas</div>';
        document.getElementById('listaEnDuda').innerHTML = enDuda.length ? enDuda.map(d => `<div class="lesion-item"><span>${d.nombre}</span><span class="tag-gtd">${d.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin jugadores en duda</div>';

    } catch (err) {
        document.getElementById('nombreEquipo').textContent = "Error plantel: " + err.message;
    }
}

async function cargarPartidos() {
    const cont = document.getElementById('partidosContainer');
    try {
        const data = await pedirESPN('https://espn.com');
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

async function cargarPosiciones() {
    try {
        const data = await pedirESPN('https://espn.com');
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
