function cargarProyeccionPlayoffs() {
    const cont = document.getElementById('playoffsProyeccion');
    if (!cont || !db.standings?.children?.length) return;

    const armarConferencia = (lista, titulo, colorTitulo) => {
        const ord = [...lista].sort((a, b) => (b.stats.find(s => s.name === 'winPercent')?.value || 0) - (a.stats.find(s => s.name === 'winPercent')?.value || 0));
        if (ord.length < 10) return '';

        const getTeam = (pos) => {
            const item = ord[pos - 1];
            const eqInfo = listaEquipos.find(e => e.id === item.team.id);
            const logo = item.team.logos?.[0]?.href || eqInfo?.logos?.[0]?.href || '';
            return {
                pos,
                nombre: item.team.shortDisplayName || item.team.displayName,
                logo
            };
        };

        const filaCruce = (t1, t2, etiqueta = '') => `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:8px 12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; font-size:0.88rem;">
                <span style="display:flex; align-items:center; gap:6px;">
                    <strong style="color:#94a3b8;">#${t1.pos}</strong>
                    <img src="${t1.logo}" width="20">
                    <strong>${t1.nombre}</strong>
                </span>
                <span style="color:#64748b; font-size:0.78rem; font-weight:bold;">${etiqueta || 'VS'}</span>
                <span style="display:flex; align-items:center; gap:6px;">
                    <strong>${t2.nombre}</strong>
                    <img src="${t2.logo}" width="20">
                    <strong style="color:#94a3b8;">#${t2.pos}</strong>
                </span>
            </div>
        `;

        const t1 = getTeam(1), t2 = getTeam(2), t3 = getTeam(3), t4 = getTeam(4), t5 = getTeam(5);
        const t6 = getTeam(6), t7 = getTeam(7), t8 = getTeam(8), t9 = getTeam(9), t10 = getTeam(10);

        return `
            <div class="copa-card" style="margin-bottom:0;">
                <div class="copa-titulo" style="color:${colorTitulo}; font-size:1.1rem;">🏆 Proyección ${titulo} (Hoy)</div>
                
                <div style="color:#fbbf24; font-size:0.82rem; font-weight:bold; margin-bottom:8px;">⚡ TORNEO PLAY-IN</div>
                ${filaCruce(t7, t8, 'Por #7')}
                ${filaCruce(t9, t10, 'Eliminación')}

                <div style="color:#38bdf8; font-size:0.82rem; font-weight:bold; margin-top:15px; margin-bottom:8px;">🔥 PRIMERA RONDA PLAYOFFS</div>
                ${filaCruce(t1, t8, '1 vs 8*')}
                ${filaCruce(t4, t5, '4 vs 5')}
                ${filaCruce(t3, t6, '3 vs 6')}
                ${filaCruce(t2, t7, '2 vs 7*')}
                <div style="color:#64748b; font-size:0.72rem; margin-top:6px;">* Sujeto a resultados del Play-In</div>
            </div>
        `;
    };

    cont.innerHTML = `
        <h3 style="color:#fff; margin-bottom:15px;">🔮 Si la temporada terminara hoy...</h3>
        <div class="dos-columnas">
            ${armarConferencia(db.standings.children[0].standings.entries, 'Conferencia Este', '#38bdf8')}
            ${armarConferencia(db.standings.children[1].standings.entries, 'Conferencia Oeste', '#f87171')}
        </div>
    `;
}
