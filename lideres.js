function cargarLideres() {
    const cont = document.getElementById('lideresContainer');
    const allStats = db.player_stats?.athletes || [];
    const catDefs = db.player_stats?.categories || [];

    if (!allStats.length || !catDefs.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">Aún no hay estadísticas individuales disponibles.</p>';
        return;
    }

    const getIdx = (catName, statName) => {
        const cIdx = catDefs.findIndex(c => c.name === catName);
        if (cIdx === -1) return { cIdx: -1, sIdx: -1 };
        const sIdx = (catDefs[cIdx].names || []).indexOf(statName);
        return { cIdx, sIdx };
    };

    const idxPts = getIdx('offensive', 'avgPoints');
    const idxReb = getIdx('general', 'avgRebounds');
    const idxAst = getIdx('offensive', 'avgAssists');
    const idx3Pm = getIdx('offensive', 'avgThreePointFieldGoalsMade');
    const idxGp  = getIdx('general', 'gamesPlayed');

    const getVal = (cats, idxObj) => {
        if (idxObj.cIdx === -1 || idxObj.sIdx === -1) return 0;
        const catName = catDefs[idxObj.cIdx].name;
        const pCat = cats.find(c => c.name === catName);
        return parseFloat(pCat?.values?.[idxObj.sIdx] || 0);
    };

    // Procesar jugadores con al menos 5 partidos jugados para evitar promedios irreales de 1 solo juego
    const lista = allStats.map(item => {
        const cats = item.categories || [];
        const eqId = item.athlete?.team?.id;
        const eqObj = listaEquipos.find(e => e.id === eqId);
        return {
            nombre: item.athlete?.displayName || 'Jugador',
            logo: eqObj?.logos?.[0]?.href || item.athlete?.team?.logo || '',
            abbr: eqObj?.abbreviation || item.athlete?.team?.abbreviation || '',
            gp: getVal(cats, idxGp),
            pts: getVal(cats, idxPts),
            reb: getVal(cats, idxReb),
            ast: getVal(cats, idxAst),
            tpm: getVal(cats, idx3Pm)
        };
    }).filter(j => j.gp >= 5);

    const crearTarjeta = (titulo, icono, campo, sufijo = '') => {
        const top25 = [...lista].sort((a, b) => b[campo] - a[campo]).slice(0, 25);
        const filas = top25.map((j, i) => `
            <tr>
                <td style="width:28px; color:${i === 0 ? '#fbbf24' : '#94a3b8'}; font-weight:bold;">${i + 1}</td>
                <td style="display:flex; align-items:center; gap:8px;">
                    <img src="${j.logo}" width="20" height="20">
                    <strong>${j.nombre}</strong>
                    <span style="color:#64748b; font-size:0.75rem;">${j.abbr}</span>
                </td>
                <td style="text-align:right; font-weight:bold; color:#38bdf8;">${j[campo].toFixed(1)}${sufijo}</td>
            </tr>
        `).join('');

        return `<div class="copa-card" style="margin-bottom:0;">
            <div class="copa-titulo" style="color:#fff; font-size:1.05rem;">${icono} ${titulo}</div>
            <table>
                <thead><tr><th>#</th><th>Jugador</th><th style="text-align:right;">Prom.</th></tr></thead>
                <tbody>${filas}</tbody>
            </table>
        </div>`;
    };

    cont.innerHTML =
        crearTarjeta('Máximos Anotadores (PTS)', '🔥', 'pts') +
        crearTarjeta('Mejores Reboteadores (REB)', '💪', 'reb') +
        crearTarjeta('Líderes en Asistencias (AST)', '🎯', 'ast') +
        crearTarjeta('Triples por Partido (3PM)', '🏹', 'tpm');
}
