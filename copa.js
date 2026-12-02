function cargarCopa() {
    const cont = document.getElementById('copaContainer');
    const eventos = db.cup_games?.events || [];
    if (!eventos.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">Aún no hay partidos de NBA Cup registrados.</p>';
        return;
    }

    const grupos = {};
    const eliminatorias = [];

    eventos.forEach(ev => {
        const comp = ev.competitions?.[0];
        if (!comp) return;
        const nota = comp.notes?.[0]?.headline || '';
        const matchGrupo = nota.match(/(East|West)\s+Group\s+[ABC]/i);
        const state = comp.status?.type?.state || ev.status?.type?.state || 'pre';

        const getLogo = (c) => c.team?.logo || c.team?.logos?.[0]?.href || '';
        const getScore = (c) => parseInt(c.score?.displayValue ?? c.score) || 0;

        if (matchGrupo) {
            const nombreGrupo = matchGrupo[0];
            if (!grupos[nombreGrupo]) grupos[nombreGrupo] = {};

            comp.competitors.forEach(c => {
                const id = c.team.id;
                if (!grupos[nombreGrupo][id]) {
                    grupos[nombreGrupo][id] = {
                        nombre: c.team.shortDisplayName || c.team.displayName,
                        logo: getLogo(c),
                        pj: 0, g: 0, p: 0, pf: 0, pc: 0
                    };
                }
            });

            if (state === 'post') {
                const [c1, c2] = comp.competitors;
                const s1 = getScore(c1), s2 = getScore(c2);
                const t1 = grupos[nombreGrupo][c1.team.id], t2 = grupos[nombreGrupo][c2.team.id];
                t1.pj++; t2.pj++; t1.pf += s1; t1.pc += s2; t2.pf += s2; t2.pc += s1;
                if (s1 > s2) { t1.g++; t2.p++; } else { t2.g++; t1.p++; }
            }
        } else {
            eliminatorias.push(ev);
        }
    });

    let html = '';

    if (eliminatorias.length > 0) {
        html += `<div style="grid-column: 1 / -1;"><h3 style="color:#fbbf24; margin-top:0;">🔥 Partidos y Cruces NBA Cup</h3><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:15px;">`;
        eliminatorias.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(ev => {
            const comp = ev.competitions[0];
            const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[0];
            const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[1];
            const state = comp.status?.type?.state || 'pre';
            const getLogo = (c) => c.team?.logo || c.team?.logos?.[0]?.href || '';
            const getScore = (c) => c.score?.displayValue ?? c.score ?? '-';
            const fecha = new Date(ev.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            const info = state === 'pre' ? `Próximo: ${fecha} hs` : (comp.status?.type?.detail || 'Finalizado');

            html += `<div class="copa-card"><div class="copa-titulo">${comp.notes?.[0]?.headline || 'Emirates NBA Cup'}</div><div style="display:flex;align-items:center;gap:8px;margin:6px 0;"><img src="${getLogo(away)}" width="20"> ${away.team.shortDisplayName || away.team.displayName} <strong>(${state === 'pre' ? '-' : getScore(away)})</strong></div><div style="display:flex;align-items:center;gap:8px;margin:6px 0;"><img src="${getLogo(home)}" width="20"> ${home.team.shortDisplayName || home.team.displayName} <strong>(${state === 'pre' ? '-' : getScore(home)})</strong></div><div style="color:#38bdf8;font-size:0.8rem;margin-top:6px;">${info}</div></div>`;
        });
        html += `</div></div>`;
    }

    Object.keys(grupos).sort().forEach(nombreGrupo => {
        const lista = Object.values(grupos[nombreGrupo]).sort((a, b) => (b.g !== a.g) ? b.g - a.g : (b.pf - b.pc) - (a.pf - a.pc));
        const filas = lista.map((t, i) => {
            const dif = t.pf - t.pc;
            const borde = i === 0 ? 'border-left: 3px solid #3b82f6;' : (i === 1 ? 'border-left: 3px solid #f59e0b;' : 'border-left: 3px solid transparent;');
            return `<tr><td style="${borde} padding-left:10px;">${i + 1}</td><td style="display:flex; align-items:center; gap:8px;"><img src="${t.logo}" width="22" height="22"> <strong>${t.nombre}</strong></td><td>${t.pj}</td><td>${t.g}</td><td>${t.p}</td><td>${t.pf}</td><td>${t.pc}</td><td><strong>${dif > 0 ? '+' + dif : dif}</strong></td></tr>`;
        }).join('');
        html += `<div class="copa-card" style="grid-column: 1 / -1;"><div class="copa-titulo" style="color:#fff; font-size:1.05rem;">${nombreGrupo}</div><table><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>P</th><th>Pts+</th><th>Pts-</th><th>Dif.</th></tr></thead><tbody>${filas}</tbody></table></div>`;
    });

    cont.innerHTML = html;
}
