function cargarEquipo() {
    const teamId = document.getElementById('teamSelector').value;
    const eq = listaEquipos.find(e => e.id === teamId);
    if (!eq || !db) return;

    const logo = eq.logos?.[0]?.href || '';
    document.getElementById('nombreEquipo').innerHTML = `<span style="display:flex;align-items:center;gap:12px;"><img src="${logo}" width="36"> ${eq.displayName}</span>`;
    document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');

    // Buscar récord real en standings
    let recordStr = '';
    (db.standings?.children || []).forEach(conf => {
        const st = (conf.standings?.entries || []).find(e => e.team.id === teamId);
        if (st) {
            const g = st.stats.find(s => s.name === 'wins')?.value || 0;
            const p = st.stats.find(s => s.name === 'losses')?.value || 0;
            recordStr = `Récord 2026-27: ${g}-${p} | `;
        }
    });
    document.getElementById('recordEquipo').textContent = `${recordStr}Sede: ${eq.location}`;

    // Buscar próximo partido real del equipo en week_games
    const proxEv = (db.week_games?.events || [])
        .filter(ev => {
            const comp = ev.competitions?.[0];
            const st = comp?.status?.type?.state || 'pre';
            return st !== 'post' && comp?.competitors?.some(c => c.team.id === teamId);
        })
        .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

    if (proxEv) {
        const comp = proxEv.competitions[0];
        const rival = comp.competitors.find(c => c.team.id !== teamId);
        const esLocal = comp.competitors.find(c => c.team.id === teamId)?.homeAway === 'home';
        const fecha = new Date(proxEv.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        document.getElementById('proximoPartido').textContent = `Próximo: ${esLocal ? 'vs' : '@'} ${rival?.team?.shortDisplayName || rival?.team?.displayName} (${fecha} hs)`;
    } else {
        document.getElementById('proximoPartido').textContent = `Sincronizado en vivo`;
    }

    // Lesionados y En Duda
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

    // Cruzar plantel con db.player_stats
    const rosterData = db.rosters[teamId] || { athletes: [] };
    const allStats = db.player_stats?.athletes || [];
    let jugadores = [];

    (rosterData.athletes || []).forEach(p => {
        const stItem = allStats.find(a => a.athlete?.id === p.id);
        const cats = stItem?.categories || [];
        const off = cats.find(c => c.name === 'offensive')?.values || [];
        const gen = cats.find(c => c.name === 'general')?.values || [];
        // Mapear nombres de columnas si vienen en db.player_stats.categories
        const catDefs = db.player_stats?.categories || [];
        const getVal = (catName, statName) => {
            const cIdx = catDefs.findIndex(c => c.name === catName);
            if (cIdx === -1) return 0;
            const sIdx = (catDefs[cIdx].names || []).indexOf(statName);
            if (sIdx === -1) return 0;
            const pCat = cats.find(c => c.name === catName);
            return parseFloat(pCat?.values?.[sIdx] || 0);
        };

        const pts = getVal('offensive', 'avgPoints');
        const reb = getVal('general', 'avgRebounds');
        const ast = getVal('offensive', 'avgAssists');
        const tpm = getVal('offensive', 'avgThreePointFieldGoalsMade');
        const fg  = getVal('offensive', 'fieldGoalPct');
        const min = getVal('general', 'avgMinutes');

        jugadores.push({
            nombre: p.displayName,
            pos: traducirPos(p.position?.abbreviation),
            pts: pts.toFixed(1),
            reb: reb.toFixed(1),
            ast: ast.toFixed(1),
            tpm: tpm.toFixed(1),
            fg: fg.toFixed(1),
            scoreTitular: min > 0 ? min : pts,
            ptsNum: pts,
            fuera: nombresFuera.has(p.displayName)
        });
    });

    jugadores.sort((a, b) => b.ptsNum - a.ptsNum);
    const quinteto = [...jugadores].filter(j => !j.fuera).sort((a, b) => b.scoreTitular - a.scoreTitular).slice(0, 5);

    const qDiv = document.getElementById('quintetoContainer');
    const tBody = document.getElementById('tablaStats');
    qDiv.innerHTML = ''; tBody.innerHTML = '';

        quinteto.forEach(j => {
        qDiv.innerHTML += `<div class="jugador-card" style="border-top-color:#${eq.color || '3b82f6'}">
            <div class="posicion">${j.pos}</div>
            <div class="jugador-nombre" style="margin-bottom:8px;">${j.nombre}</div>
            <div class="stats-mini" style="margin-bottom:3px; color:#fff;">🔥 <strong>${j.pts} PTS</strong></div>
            <div class="stats-mini" style="margin-bottom:3px;">💪 ${j.reb} REB</div>
            <div class="stats-mini" style="margin-bottom:3px;">🤝 ${j.ast} AST</div>
            <div class="stats-mini" style="color:#38bdf8;">🏹 ${j.tpm} 3PM</div>
        </div>`;
    });


    jugadores.forEach(j => {
        tBody.innerHTML += `<tr><td><strong>${j.nombre}</strong></td><td>${j.pos}</td><td>${j.pts}</td><td>${j.reb}</td><td>${j.ast}</td><td>${j.tpm}</td><td>${j.fg}%</td></tr>`;
    });

    document.getElementById('listaLesionados').innerHTML = lesionados.length ? lesionados.map(l => `<div class="lesion-item"><span>${l.nombre}</span><span class="tag-out">${l.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin bajas confirmadas</div>';
    document.getElementById('listaEnDuda').innerHTML = enDuda.length ? enDuda.map(d => `<div class="lesion-item"><span>${d.nombre}</span><span class="tag-gtd">${d.detalle}</span></div>`).join('') : '<div style="color:#64748b; font-size:0.85rem;">Sin jugadores en duda</div>';
}
