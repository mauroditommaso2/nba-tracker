function cargarProyeccionPlayoffs() {
    const cont = document.getElementById('playoffsProyeccion');
    if (!cont || !db.standings?.children?.length) return;

    // Filtrar únicamente partidos que realmente sean de Postemporada (season.type === 3)
    const eventosPost = (db.postseason?.events || []).filter(ev => ev.season?.type === 3);
    const primerEquipo = db.standings.children[0]?.standings?.entries?.[0];
    const g0 = primerEquipo?.stats?.find(s => s.name === 'wins')?.value || 0;
    const p0 = primerEquipo?.stats?.find(s => s.name === 'losses')?.value || 0;
    const temporadaTerminada = (g0 + p0) >= 82 || eventosPost.length > 0;


    // 1. MODO POSTEMPORADA REAL (Cuando terminan los 82 partidos o arrancan Play-In / Playoffs)
    if (temporadaTerminada) {
        if (!eventosPost.length) {
            cont.innerHTML = `<div class="copa-card"><div class="copa-titulo" style="color:#fbbf24;">🏆 Fase Regular Finalizada</div><p style="color:#cbd5e1;">Los cruces oficiales de Play-In y Playoffs se están cargando.</p></div>`;
            return;
        }

        // Agrupar partidos reales por ronda (Play-In, First Round, Semifinals, Conf Finals, NBA Finals)
        const rondas = {};
        eventosPost.forEach(ev => {
            const comp = ev.competitions?.[0];
            const nota = comp?.notes?.[0]?.headline || 'Playoffs NBA';
            if (!rondas[nota]) rondas[nota] = [];
            rondas[nota].push(ev);
        });

        let htmlPost = `<h3 style="color:#fbbf24; margin-bottom:15px;">🏆 Cuadro Oficial de Play-In y Playoffs</h3><div class="dos-columnas">`;
        Object.keys(rondas).forEach(nombreRonda => {
            const cards = rondas[nombreRonda].map(ev => {
                const comp = ev.competitions[0];
                const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[0];
                const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[1];
                const st = comp.status?.type?.state || 'pre';
                const serieTxt = comp.series?.summary || (st === 'pre' ? new Date(ev.date).toLocaleDateString('es-AR') : comp.status?.type?.detail);
                return `<div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px; margin-bottom:8px;">
                    <div style="color:#38bdf8; font-size:0.75rem; font-weight:bold; margin-bottom:5px;">${serieTxt}</div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                        <span style="display:flex; align-items:center; gap:6px;"><img src="${away.team.logo}" width="18"> <strong>${away.team.shortDisplayName}</strong></span>
                        <strong>${st === 'pre' ? '-' : away.score}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span style="display:flex; align-items:center; gap:6px;"><img src="${home.team.logo}" width="18"> <strong>${home.team.shortDisplayName}</strong></span>
                        <strong>${st === 'pre' ? '-' : home.score}</strong>
                    </div>
                </div>`;
            }).join('');

            htmlPost += `<div class="copa-card" style="margin-bottom:0;"><div class="copa-titulo" style="color:#fff;">${nombreRonda}</div>${cards}</div>`;
        });
        htmlPost += `</div>`;
        cont.innerHTML = htmlPost;
        return;
    }

    // 2. MODO PROYECCIÓN (Mientras se juega la Temporada Regular)
    const armarConferencia = (lista, titulo, colorTitulo) => {
        const ord = [...lista].sort((a, b) => (b.stats.find(s => s.name === 'winPercent')?.value || 0) - (a.stats.find(s => s.name === 'winPercent')?.value || 0));
        if (ord.length < 10) return '';

        const getTeam = (pos) => {
            const item = ord[pos - 1];
            const eqInfo = listaEquipos.find(e => e.id === item.team.id);
            const logo = item.team.logos?.[0]?.href || eqInfo?.logos?.[0]?.href || '';
            return { pos, nombre: item.team.shortDisplayName || item.team.displayName, logo };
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
