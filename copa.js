function cargarCopa() {
    const cont = document.getElementById('copaContainer');
    const eventos = db.cup_games?.events || [];
    if (!eventos.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">Aún no hay partidos de NBA Cup registrados en esta temporada.</p>';
        return;
    }

    const grupos = {};
    const eliminatorias = [];

    eventos.forEach(ev => {
        const comp = ev.competitions[0];
        const nota = comp.notes?.[0]?.headline || '';
        const matchGrupo = nota.match(/(East|West)\s+Group\s+[ABC]/i);
        const state = ev.status.type.state;

        if (matchGrupo) {
            const nombreGrupo = matchGrupo[0];
            if (!grupos[nombreGrupo]) grupos[nombreGrupo] = {};

            comp.competitors.forEach(c => {
                const id = c.team.id;
                if (!grupos[nombreGrupo][id]) {
                    grupos[nombreGrupo][id] = {
                        nombre: c.team.shortDisplayName || c.team.displayName,
                        logo: c.team.logo,
                        pj: 0, g: 0, p: 0, pf: 0, pc: 0
                    };
                }
            });

            if (state === 'post') {
                const [c1, c2] = comp.competitors;
                const s1 = parseInt(c1.score) || 0, s2 = parseInt(c2.score) || 0;
                const t1 = grupos[nombreGrupo][c1.team.id], t2 = grupos[nombreGrupo][c2.team.id];
                t1.pj++; t2.pj++; t1.pf += s1; t1.pc += s2; t2.pf += s2; t2.pc += s1;
                if (s1 > s2) { t1.g++; t2.p++; } else { t2.g++; t1.p++; }
            }
        } else {
            eliminatorias.push(ev);
        }
    });

    let html = '';

    // 1. Mostrar Llave Eliminatoria si existen partidos de Cuartos/Semis/Final
    if (eliminatorias.length > 0) {
        html += `<div style="grid-column: 1 / -1;"><h3 style="color:#fbbf24; margin-top:0;">🔥 Fase Eliminatoria</h3><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:15px;">`;
        eliminatorias.forEach(ev => {
            const comp = ev.competitions[0];
            const home = comp.competitors.find(c => c.homeAway === 'home');
            const away = comp.competitors.find(c => c.homeAway === 'away');
            const state = ev.status.type.state;
            const fecha = new Date(ev.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            html += `<div class="copa-card"><div class="copa-titulo">${comp.notes?.[0]?.headline || 'NBA Cup'}</div><div style="display:flex;align-items:center;gap:8px;margin:6px 0;"><img src="${away.team.logo}" width="20"> ${away.team.shortDisplayName} <strong>(${state === 'pre' ? '-' : away.score})</strong></div><div style="display:flex;align-items:center;gap:8px;margin:6px 0;"><img src="${home.team.logo}" width="20"> ${home.team.shortDisplayName} <strong>(${state === 'pre' ? '-' : home.score})</strong></div><div style="color:#38bdf8;font-size:0.8rem;margin-top:6px;">${state === 'pre' ? fecha + ' hs' : ev.status.type.detail}</div></div>`;
        });
        html += `</div></div>`;
    }

    // 2. Mostrar los 6 Grupos ordenados alfabéticamente con estilo Google/NBA
    Object.keys(grupos).sort().forEach(nombreGrupo => {
        const lista = Object.values(grupos[nombreGrupo]).sort((a, b) => {
            if (b.g !== a.g) return b.g - a.g;
            return (b.pf - b.pc) - (a.pf - a.pc);
        });

        const filas = lista.map((t, i) => {
            const dif = t.pf - t.pc;
            const borde = i === 0 ? 'border-left: 3px solid #3b82f6;' : (i === 1 ? 'border-left: 3px solid #f59e0b;' : 'border-left: 3px solid transparent;');
            return `<tr>
                <td style="${borde} padding-left:10px;">${i + 1}</td>
                <td style="display:flex; align-items:center; gap:8px;"><img src="${t.logo}" width="22" height="22"> <strong>${t.nombre}</strong></td>
                <td>${t.pj}</td><td>${t.g}</td><td>${t.p}</td><td>${t.pf}</td><td>${t.pc}</td><td><strong>${dif > 0 ? '+' + dif : dif}</strong></td>
            </tr>`;
        }).join('');

        html += `<div class="copa-card" style="grid-column: 1 / -1;">
            <div class="copa-titulo" style="color:#fff; font-size:1.05rem;">${nombreGrupo}</div>
            <table>
                <thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>P</th><th>Pts+</th><th>Pts-</th><th>Dif.</th></tr></thead>
                <tbody>${filas}</tbody>
            </table>
        </div>`;
    });

    cont.innerHTML = html;
}

