function iniciarComparador() {
    const selA = document.getElementById('compTeamA');
    const selB = document.getElementById('compTeamB');
    const atajosDiv = document.getElementById('atajosPartidosHoy');
    if (!selA || !selB || !listaEquipos.length) return;

    const prevA = selA.value, prevB = selB.value;
    selA.innerHTML = ''; selB.innerHTML = '';

    listaEquipos.forEach((eq) => {
        selA.innerHTML += `<option value="${eq.id}">${eq.displayName}</option>`;
        selB.innerHTML += `<option value="${eq.id}">${eq.displayName}</option>`;
    });

    if (prevA && prevB) {
        selA.value = prevA; selB.value = prevB;
    } else if (listaEquipos.length > 1) {
        selA.selectedIndex = 0;
        selB.selectedIndex = 1;
    }

    const diaNBA = (fechaObj) => {
        const d = new Date(fechaObj.getTime() - 4 * 60 * 60 * 1000);
        return d.toLocaleDateString('es-AR');
    };

    const mapaEv = new Map();
    (db.week_games?.events || []).forEach(ev => mapaEv.set(ev.id, ev));
    (db.scoreboard?.events || []).forEach(ev => mapaEv.set(ev.id, ev));

    const jornadaHoy = diaNBA(new Date());
    const eventosHoy = Array.from(mapaEv.values()).filter(ev => {
        const comp = ev.competitions?.[0];
        const st = comp?.status?.type?.state || ev.status?.type?.state || 'pre';
        return st === 'in' || diaNBA(new Date(ev.date)) === jornadaHoy;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));

    atajosDiv.innerHTML = eventosHoy.length ? '<span style="color:#94a3b8; font-size:0.82rem; align-self:center;">⚡ Duelos de hoy:</span>' : '';
    eventosHoy.forEach(ev => {
        const comp = ev.competitions?.[0];
        const away = comp?.competitors?.find(c => c.homeAway === 'away');
        const home = comp?.competitors?.find(c => c.homeAway === 'home');
        if (away && home) {
            atajosDiv.innerHTML += `<button onclick="seleccionarDuelo('${away.team.id}', '${home.team.id}')" style="background:#0f172a; color:#cbd5e1; border:1px solid #334155; border-radius:6px; padding:5px 10px; font-size:0.8rem; cursor:pointer;">${away.team.abbreviation} @ ${home.team.abbreviation}</button>`;
        }
    });

    renderComparador();
}

function seleccionarDuelo(idA, idB) {
    document.getElementById('compTeamA').value = idA;
    document.getElementById('compTeamB').value = idB;
    renderComparador();
}

function buscarTitularesConfirmados(teamId) {
    const diaNBA = (fechaObj) => new Date(fechaObj.getTime() - 4 * 60 * 60 * 1000).toLocaleDateString('es-AR');
    const jornadaHoy = diaNBA(new Date());

    // Buscar si el equipo juega hoy y ya tiene boxscore con 5 titulares confirmados (starter: true)
    const eventos = [...(db.scoreboard?.events || []), ...(db.week_games?.events || [])];
    const evHoy = eventos.find(ev => {
        const comp = ev.competitions?.[0];
        const st = comp?.status?.type?.state || ev.status?.type?.state || 'pre';
        const juega = comp?.competitors?.some(c => c.team.id === teamId);
        return juega && (st === 'in' || diaNBA(new Date(ev.date)) === jornadaHoy);
    });

    if (!evHoy || !db.boxscores?.[evHoy.id]) return null;
    const eqBox = (db.boxscores[evHoy.id].players || []).find(p => p.team?.id === teamId);
    const atletas = eqBox?.statistics?.[0]?.athletes || [];
    const titulares = atletas.filter(a => a.starter === true).map(a => a.athlete?.id);

    return titulares.length === 5 ? new Set(titulares) : null;
}

function obtenerDatosEquipoComp(teamId) {
    const eq = listaEquipos.find(e => e.id === teamId);
    let record = '0-0', posConf = '-';
    (db.standings?.children || []).forEach((conf, cIdx) => {
        const ord = [...(conf.standings?.entries || [])].sort((a, b) => (b.stats.find(s => s.name === 'winPercent')?.value || 0) - (a.stats.find(s => s.name === 'winPercent')?.value || 0));
        const idx = ord.findIndex(e => e.team.id === teamId);
        if (idx !== -1) {
            const st = ord[idx];
            const g = st.stats.find(s => s.name === 'wins')?.value || 0;
            const p = st.stats.find(s => s.name === 'losses')?.value || 0;
            record = `${g}-${p}`;
            posConf = `#${idx + 1} ${cIdx === 0 ? 'Este' : 'Oeste'}`;
        }
    });

    let bajas = [], duda = [], fueraSet = new Set();
    const gLes = (db.injuries?.injuries || []).find(g => g.id === teamId || g.displayName === eq?.displayName);
    (gLes?.injuries || []).forEach(inj => {
        const nom = inj.athlete?.displayName || 'Jugador';
        const st = inj.status || 'Out';
        if (st.toLowerCase().includes('out')) { bajas.push(`${nom} (${st})`); fueraSet.add(nom); }
        else duda.push(`${nom} (${st})`);
    });

    const catDefs = db.player_stats?.categories || [];
    const allStats = db.player_stats?.athletes || [];
    const getVal = (cats, catName, statName) => {
        const cIdx = catDefs.findIndex(c => c.name === catName);
        if (cIdx === -1) return 0;
        const sIdx = (catDefs[cIdx].names || []).indexOf(statName);
        if (sIdx === -1) return 0;
        return parseFloat(cats.find(c => c.name === catName)?.values?.[sIdx] || 0);
    };

    const jugadores = (db.rosters?.[teamId]?.athletes || []).map(p => {
        const cats = allStats.find(a => a.athlete?.id === p.id)?.categories || [];
        const pts = getVal(cats, 'offensive', 'avgPoints');
        const reb = getVal(cats, 'general', 'avgRebounds');
        const ast = getVal(cats, 'offensive', 'avgAssists');
        const tpm = getVal(cats, 'offensive', 'avgThreePointFieldGoalsMade');
        const min = getVal(cats, 'general', 'avgMinutes');
        return { id: p.id, nombre: p.displayName, pos: traducirPos(p.position?.abbreviation), pts, reb, ast, tpm, score: min > 0 ? min : pts, fuera: fueraSet.has(p.displayName) };
    });


    // 1. Verificar RotoWire primero (mapeando abreviaturas ESPN -> RotoWire)
    const mapRoto = { 'GS': 'GSW', 'NY': 'NYK', 'NO': 'NOP', 'SA': 'SAS', 'UTAH': 'UTA', 'WSH': 'WAS', 'BKN': 'BKN', 'PHX': 'PHX' };
    const abbrRoto = mapRoto[eq?.abbreviation] || eq?.abbreviation;
    const rotoInfo = db.rotowire?.[abbrRoto];

    let quinteto = [];
    let confirmado = false;
    let fuente = '';

    if (rotoInfo && rotoInfo.players?.length === 5) {
        confirmado = rotoInfo.status === 'Confirmed';
        fuente = ' (RotoWire)';
        quinteto = rotoInfo.players.map(nomRoto => {
            const found = jugadores.find(j => j.nombre.toLowerCase() === nomRoto.toLowerCase());
            return found || { nombre: nomRoto, pos: '-', pts: 0, reb: 0, ast: 0, tpm: 0 };
        });
    } else {
        const idsConfirmados = buscarTitularesConfirmados(teamId);
        confirmado = idsConfirmados !== null;
        quinteto = confirmado
            ? jugadores.filter(j => idsConfirmados.has(j.id))
            : jugadores.filter(j => !j.fuera).sort((a, b) => b.score - a.score).slice(0, 5);
    }

    const suma = quinteto.reduce((acc, j) => ({ pts: acc.pts + j.pts, reb: acc.reb + j.reb, ast: acc.ast + j.ast, tpm: acc.tpm + j.tpm }), { pts: 0, reb: 0, ast: 0, tpm: 0 });

    return { eq, record, posConf, quinteto, suma, bajas, duda, confirmado, fuente };
}



   

function calcularProbabilidad(a, b) {
    // 1. Verificar si juegan entre si hoy y ESPN tiene predictor oficial
    const diaNBA = (fechaObj) => new Date(fechaObj.getTime() - 4 * 60 * 60 * 1000).toLocaleDateString('es-AR');
    const jornadaHoy = diaNBA(new Date());
    const eventos = [...(db.scoreboard?.events || []), ...(db.week_games?.events || [])];

    const dueloHoy = eventos.find(ev => {
        const comp = ev.competitions?.[0];
        const ids = (comp?.competitors || []).map(c => c.team?.id);
        return ids.includes(a.eq?.id) && ids.includes(b.eq?.id) && diaNBA(new Date(ev.date)) === jornadaHoy;
    });

       const boxDuelo = dueloHoy ? db.boxscores?.[dueloHoy.id] : null;
    if (boxDuelo) {
        const comp = dueloHoy.competitions[0];
        const homeId = comp.competitors.find(c => c.homeAway === 'home')?.team?.id;

        // 1A. Si el partido ya empezó o ESPN publicó winprobability
        const wp = boxDuelo.winprobability || [];
        if (wp.length > 0) {
            const ultimo = wp[wp.length - 1];
            const pHome = parseFloat(ultimo.homeWinPercentage || 0.5) * 100;
            const pAway = 100 - pHome;
            const probA = (a.eq?.id === homeId) ? pHome : pAway;
            const probB = 100 - probA;
            return { probA: probA.toFixed(1), probB: probB.toFixed(1), fuente: '📊 ESPN Win Probability (En Vivo)' };
        }

        // 1B. Si aún no empezó, usar probabilidades implícitas de ESPN Pickcenter
        const pc = boxDuelo.pickcenter?.[0];
        const mlHome = pc?.homeTeamOdds?.moneyLine;
        const mlAway = pc?.awayTeamOdds?.moneyLine;
        if (mlHome && mlAway) {
            const impl = (ml) => ml < 0 ? (-ml) / (-ml + 100) : 100 / (ml + 100);
            const rawH = impl(mlHome), rawA = impl(mlAway);
            const pHome = (rawH / (rawH + rawA)) * 100;
            const pAway = 100 - pHome;
            const probA = (a.eq?.id === homeId) ? pHome : pAway;
            const probB = 100 - probA;
            return { probA: probA.toFixed(1), probB: probB.toFixed(1), fuente: '📊 ESPN Odds / Mercado Oficial' };
        }
    }


    // 2. Si no juegan hoy, calcular modelo por Record + Poder del Quinteto Sano
    const getWinPct = (id) => {
        let pct = 0.5;
        (db.standings?.children || []).forEach(conf => {
            const st = (conf.standings?.entries || []).find(e => e.team.id === id);
            if (st) pct = parseFloat(st.stats.find(s => s.name === 'winPercent')?.value || 0.5);
        });
        return pct;
    };

    const scoreA = (getWinPct(a.eq?.id) * 100) + (a.suma.pts * 0.45);
    const scoreB = (getWinPct(b.eq?.id) * 100) + (b.suma.pts * 0.45);
    const total = (scoreA + scoreB) || 1;
    const probA = Math.min(92, Math.max(8, (scoreA / total) * 100));
    const probB = 100 - probA;

    return { probA: probA.toFixed(1), probB: probB.toFixed(1), fuente: '🧮 Modelo Rendimiento + Quinteto Sano' };
}

function renderComparador() {
    const idA = document.getElementById('compTeamA').value;
    const idB = document.getElementById('compTeamB').value;
    const cont = document.getElementById('comparadorResultado');
    if (!idA || !idB) return;

    const a = obtenerDatosEquipoComp(idA);
    const b = obtenerDatosEquipoComp(idB);
    const prob = calcularProbabilidad(a, b);

    const barraProbabilidad = `
        <div class="copa-card" style="margin-bottom:20px; text-align:center;">
            <div style="color:#94a3b8; font-size:0.8rem; margin-bottom:8px; font-weight:bold;">PROB. DE VICTORIA • ${prob.fuente}</div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:1.1rem;">
                <span style="display:flex; align-items:center; gap:8px; color:#38bdf8;">
                    <img src="${a.eq?.logos?.[0]?.href || ''}" width="24">
                    <strong>${a.eq?.shortDisplayName} ${prob.probA}%</strong>
                </span>
                <span style="display:flex; align-items:center; gap:8px; color:#fbbf24;">
                    <strong>${prob.probB}% ${b.eq?.shortDisplayName}</strong>
                    <img src="${b.eq?.logos?.[0]?.href || ''}" width="24">
                </span>
            </div>
            <div style="width:100%; height:12px; background:#1e293b; border-radius:6px; overflow:hidden; display:flex;">
                <div style="width:${prob.probA}%; background:#38bdf8; transition:width 0.4s;"></div>
                <div style="width:${prob.probB}%; background:#fbbf24; transition:width 0.4s;"></div>
            </div>
        </div>
    `;

    const cardColumna = (d) => `
        <div class="copa-card" style="margin-bottom:0; border-top: 4px solid #${d.eq?.color || '38bdf8'};">
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                <img src="${d.eq?.logos?.[0]?.href || ''}" width="40">
                <div>
                    <div style="font-size:1.25rem; font-weight:bold; color:#fff;">${d.eq?.displayName}</div>
                    <div style="color:#94a3b8; font-size:0.85rem;">Récord: <strong>${d.record}</strong> (${d.posConf})</div>
                </div>
            </div>
            <div style="background:#1e293b; padding:10px; border-radius:6px; margin-bottom:15px; font-size:0.85rem; display:flex; justify-content:space-around; text-align:center;">
                <div><div style="color:#94a3b8;">PTS Quinteto</div><strong style="color:#38bdf8; font-size:1.05rem;">${d.suma.pts.toFixed(1)}</strong></div>
                <div><div style="color:#94a3b8;">REB</div><strong style="color:#fff; font-size:1.05rem;">${d.suma.reb.toFixed(1)}</strong></div>
                <div><div style="color:#94a3b8;">AST</div><strong style="color:#fff; font-size:1.05rem;">${d.suma.ast.toFixed(1)}</strong></div>
                <div><div style="color:#94a3b8;">3PM</div><strong style="color:#fbbf24; font-size:1.05rem;">${d.suma.tpm.toFixed(1)}</strong></div>
            </div>
            <div style="font-weight:bold; color:${d.confirmado ? '#4ade80' : '#cbd5e1'}; margin-bottom:8px; font-size:0.9rem;">
                ${d.confirmado ? '✅ Quinteto Confirmado' : '🏀 Quinteto Probable'}${d.fuente || ''}
            </div>
            <table>
                <thead><tr><th>Jugador</th><th>Pos</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead>
                <tbody>
                    ${d.quinteto.map(j => `<tr><td><strong>${j.nombre}</strong></td><td>${j.pos}</td><td>${j.pts.toFixed(1)}</td><td>${j.reb.toFixed(1)}</td><td>${j.ast.toFixed(1)}</td><td style="color:#38bdf8;">${j.tpm.toFixed(1)}</td></tr>`).join('')}
                </tbody>
            </table>
            <div style="margin-top:15px; font-size:0.85rem;">
                <div style="color:#f87171; font-weight:bold; margin-bottom:4px;">🚑 Bajas (Out):</div>
                <div style="color:#cbd5e1; margin-bottom:8px;">${d.bajas.length ? d.bajas.join(' • ') : 'Sin bajas confirmadas'}</div>
                <div style="color:#fbbf24; font-weight:bold; margin-bottom:4px;">⚠️ En Duda (GTD):</div>
                <div style="color:#cbd5e1;">${d.duda.length ? d.duda.join(' • ') : 'Sin jugadores en duda'}</div>
            </div>
        </div>
    `;

    cont.innerHTML = barraProbabilidad + `<div class="dos-columnas">${cardColumna(a)}${cardColumna(b)}</div>`;
}

