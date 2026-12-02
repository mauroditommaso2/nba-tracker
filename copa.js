function cargarCopa() {
    const cont = document.getElementById('copaContainer');
    let html = '';

    const eventosCopa = db.cup_games?.events || [];
    if (eventosCopa.length > 0) {
        html += `<div style="grid-column: 1 / -1;"><h3 style="color:#fbbf24; margin-top:0;">🔥 Cruces NBA Cup</h3><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:15px;">`;
        eventosCopa.forEach(ev => {
            const comp = ev.competitions[0];
            const home = comp.competitors.find(c => c.homeAway === 'home');
            const away = comp.competitors.find(c => c.homeAway === 'away');
            const ronda = comp.notes?.[0]?.headline || 'Emirates NBA Cup';
            const state = ev.status.type.state;
            const fecha = new Date(ev.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            const info = state === 'pre' ? `Próximo: ${fecha} hs` : ev.status.type.detail;
            html += `<div class="copa-card"><div class="copa-titulo">${ronda}</div><div>${away.team.displayName} <strong>(${state === 'pre' ? '-' : away.score})</strong></div><div>${home.team.displayName} <strong>(${state === 'pre' ? '-' : home.score})</strong></div><div style="color:#38bdf8; font-size:0.8rem; margin-top:6px;">${info}</div></div>`;
        });
        html += `</div></div>`;
    }

    const conferencias = db.cup_groups?.children || [];
    if (conferencias.length > 0) {
        conferencias.forEach(conf => {
            (conf.children || [conf]).forEach(grupo => {
                const entries = grupo.standings?.entries || [];
                if (!entries.length) return;
                const ord = [...entries].sort((a, b) => (b.stats.find(s => s.name === 'winPercent')?.value || 0) - (a.stats.find(s => s.name === 'winPercent')?.value || 0));
                let filas = ord.map((item, i) => {
                    const g = item.stats.find(s => s.name === 'wins')?.value || 0;
                    const p = item.stats.find(s => s.name === 'losses')?.value || 0;
                    return `<tr><td>${i + 1}. <strong>${item.team.displayName}</strong></td><td>${g}-${p}</td></tr>`;
                }).join('');
                html += `<div class="copa-card"><div class="copa-titulo">${grupo.name || conf.name}</div><table><tbody>${filas}</tbody></table></div>`;
            });
        });
    }

    cont.innerHTML = html || '<p style="color:#94a3b8;">Esperando datos de la NBA Cup.</p>';
}
