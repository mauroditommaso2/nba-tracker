function cargarEquipo() {
    const teamId = document.getElementById('teamSelector').value;
    const eq = listaEquipos.find(e => e.id === teamId);
    if (!eq || !db) return;

    const logo = eq.logos?.[0]?.href || '';
    document.getElementById('nombreEquipo').innerHTML = '<span style="display:flex;align-items:center;gap:12px;"><img src="' + logo + '" width="36"> ' + eq.displayName + '</span>';
    document.getElementById('nombreEquipo').style.color = '#' + (eq.color || '38bdf8');

    let recordStr = '';
    (db.standings?.children || []).forEach(conf => {
        const st = (conf.standings?.entries || []).find(e => e.team.id === teamId);
        if (st) {
            const g = st.stats.find(s => s.name === 'wins')?.value || 0;
            const p = st.stats.find(s => s.name === 'losses')?.value || 0;
            recordStr = 'Récord 2026-27: ' + g + '-' + p + ' | ';
        }
    });
    document.getElementById('recordEquipo').textContent = recordStr + 'Sede: ' + eq.location;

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
        document.getElementById('proximoPartido').textContent = 'Próximo: ' + (esLocal ? 'vs' : '@') + ' ' + (rival?.team?.shortDisplayName || rival?.team?.displayName) + ' (' + fecha + ' hs)';
    } else {
        document.getElementById('proximoPartido').textContent = 'Sincronizado en vivo';
    }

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

    const rosterData = db.rosters[teamId] || { athletes: [] };
    const allStats = db.player_stats?.athletes || [];
    const catDefs = db.player_stats?.categories || [];

    const getVal = (cats, catName, statName) => {
        const cIdx = catDefs.findIndex(c => c.name === catName);
        if (cIdx === -1) return 0;
        const sIdx = (catDefs[cIdx].names || []).indexOf(statName);
        if (sIdx === -1) return 0;
        const pCat = cats.find(c => c.name === catName);
        return parseFloat(pCat?.values?.[sIdx] || 0);
    };

    let jugadores = [];
    (rosterData.athletes || []).forEach(p => {
        const stItem = allStats.find(a => a.athlete?.id === p.id);
        const cats = stItem?.categories || [];
        const pts = getVal(cats, 'offensive', 'avgPoints');
        const reb = getVal(cats, 'general', 'avgRebounds');
        const ast = getVal(cats, 'offensive', 'avgAssists');
        const tpm = getVal(cats, 'offensive', 'avgThreePointFieldGoalsMade');
        const fg  = getVal(cats, 'offensive', 'fieldGoalPct');
        const min = getVal(cats, 'general', 'avgMinutes');

        jugadores.push({
            id: p.id,
            nombre: p.displayName,
            pos: typeof traducirPos === 'function' ? traducirPos(p.position?.abbreviation) : (p.position?.abbreviation || '-'),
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
    qDiv.innerHTML = '';
    tBody.innerHTML = '';

    quinteto.forEach(j => {
        const nomSafe = j.nombre.replace(/'/g, "\\'");
        qDiv.innerHTML += '<div class="jugador-card" onclick="abrirPerfilJugador(\'' + j.id + '\', \'' + nomSafe + '\', \'' + teamId + '\')" style="cursor:pointer; border-top-color:#' + (eq.color || '3b82f6') + '" onmouseover="this.style.borderColor=\'#38bdf8\'" onmouseout="this.style.borderColor=\'#334155\'">' +
            '<div class="posicion">' + j.pos + '</div>' +
            '<div class="jugador-nombre" style="margin-bottom:8px;">' + j.nombre + '</div>' +
            '<div class="stats-mini" style="margin-bottom:3px; color:#fff;">🔥 <strong>' + j.pts + ' PTS</strong></div>' +
            '<div class="stats-mini" style="margin-bottom:3px;">💪 ' + j.reb + ' REB</div>' +
            '<div class="stats-mini" style="margin-bottom:3px;">🤝 ' + j.ast + ' AST</div>' +
            '<div class="stats-mini" style="color:#38bdf8;">🏹 ' + j.tpm + ' 3PM</div>' +
        '</div>';
    });

    jugadores.forEach(j => {
        const nomSafe = j.nombre.replace(/'/g, "\\'");
        tBody.innerHTML += '<tr onclick="abrirPerfilJugador(\'' + j.id + '\', \'' + nomSafe + '\', \'' + teamId + '\')" style="cursor:pointer;" onmouseover="this.style.background=\'#0f172a\'" onmouseout="this.style.background=\'transparent\'">' +
            '<td><strong>' + j.nombre + '</strong></td>' +
            '<td>' + j.pos + '</td>' +
            '<td>' + j.pts + '</td>' +
            '<td>' + j.reb + '</td>' +
            '<td>' + j.ast + '</td>' +
            '<td>' + j.tpm + '</td>' +
            '<td>' + j.fg + '%</td>' +
        '</tr>';
    });

    document.getElementById('listaLesionados').innerHTML = lesionados.length
        ? lesionados.map(l => '<div class="lesion-item"><span>' + l.nombre + '</span><span class="tag-out">' + l.detalle + '</span></div>').join('')
        : '<div style="color:#64748b; font-size:0.85rem;">Sin bajas confirmadas</div>';

    document.getElementById('listaEnDuda').innerHTML = enDuda.length
        ? enDuda.map(d => '<div class="lesion-item"><span>' + d.nombre + '</span><span class="tag-gtd">' + d.detalle + '</span></div>').join('')
        : '<div style="color:#64748b; font-size:0.85rem;">Sin jugadores en duda</div>';
}
