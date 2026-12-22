function posEsp(abbr) {
    const m = {
        'PG': 'Base (PG)',
        'SG': 'Escolta (SG)',
        'SF': 'Alero (SF)',
        'PF': 'Ala-pívot (PF)',
        'C':  'Pívot (C)',
        'G':  'Base/Escolta (G)',
        'F':  'Alero/Ala-pívot (F)'
    };
    return m[abbr] || abbr || '-';
}

function iniciarComparador() {
    const selA = document.getElementById('compTeamA');
    const selB = document.getElementById('compTeamB');
    const atajosDiv = document.getElementById('atajosPartidosHoy');
    if (!selA || !selB || !listaEquipos.length) return;

    const prevA = selA.value, prevB = selB.value;
    selA.innerHTML = ''; selB.innerHTML = '';

    listaEquipos.forEach((eq) => {
        selA.innerHTML += '<option value="' + eq.id + '">' + eq.displayName + '</option>';
        selB.innerHTML += '<option value="' + eq.id + '">' + eq.displayName + '</option>';
    });

    if (prevA && prevB) {
        selA.value = prevA; selB.value = prevB;
    } else if (listaEquipos.length > 1) {
        selA.selectedIndex = 0;
        selB.selectedIndex = 1;
    }

    const diaNBA = (fechaObj) => new Date(fechaObj.getTime() - 4 * 60 * 60 * 1000).toLocaleDateString('es-AR');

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
            atajosDiv.innerHTML += '<button onclick="seleccionarDuelo(\'' + away.team.id + '\', \'' + home.team.id + '\')" style="background:#0f172a; color:#cbd5e1; border:1px solid #334155; border-radius:6px; padding:5px 10px; font-size:0.8rem; cursor:pointer;">' + away.team.abbreviation + ' @ ' + home.team.abbreviation + '</button>';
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
            record = g + '-' + p;
            posConf = '#' + (idx + 1) + ' ' + (cIdx === 0 ? 'Este' : 'Oeste');
        }
    });

    let bajas = [], duda = [], fueraSet = new Set();
    const gLes = (db.injuries?.injuries || []).find(g => g.id === teamId || g.displayName === eq?.displayName);
    (gLes?.injuries || []).forEach(inj => {
        const nom = inj.athlete?.displayName || 'Jugador';
        const st = inj.status || 'Out';
        if (st.toLowerCase().includes('out')) { bajas.push(nom + ' (' + st + ')'); fueraSet.add(nom); }
        else duda.push(nom + ' (' + st + ')');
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
        return { id: p.id, nombre: p.displayName, pos: posEsp(p.position?.abbreviation), pts, reb, ast, tpm, score: min > 0 ? min : pts, fuera: fueraSet.has(p.displayName) };
    });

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

function obtenerInfoDueloHoy(a, b) {
    const diaNBA = (fechaObj) => new Date(fechaObj.getTime() - 4 * 60 * 60 * 1000).toLocaleDateString('es-AR');
    const jornadaHoy = diaNBA(new Date());
    const mapaEv = new Map();
    (db.week_games?.events || []).forEach(ev => mapaEv.set(ev.id, ev));
    (db.scoreboard?.events || []).forEach(ev => mapaEv.set(ev.id, ev));

    const dueloHoy = Array.from(mapaEv.values()).find(ev => {
        const comp = ev.competitions?.[0];
        const ids = (comp?.competitors || []).map(c => c.team?.id);
        return ids.includes(a.eq?.id) && ids.includes(b.eq?.id) && diaNBA(new Date(ev.date)) === jornadaHoy;
    });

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
    const modA = Math.min(92, Math.max(8, (scoreA / total) * 100));
    let previo = { probA: modA.toFixed(1), probB: (100 - modA).toFixed(1), fuente: '🧮 Modelo Rendimiento + Quinteto Sano' };

    let enVivo = null;
    let infoPartidoHtml = '';

    if (dueloHoy) {
        const comp = dueloHoy.competitions[0];
        const homeId = comp.competitors.find(c => c.homeAway === 'home')?.team?.id;
        const st = comp.status?.type?.state || 'pre';
        const fecha = new Date(dueloHoy.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

        // Traducir transmisiones de EE. UU. a plataformas disponibles en Argentina
        const rawNombres = [];
        (comp.broadcasts || []).forEach(br => (br.names || []).forEach(n => rawNombres.push(n.toLowerCase())));
        (comp.geoBroadcasts || []).forEach(gb => { if (gb.media?.shortName) rawNombres.push(gb.media.shortName.toLowerCase()); });
        const txtBr = rawNombres.join(' ');

        const plataformasAR = ['NBA League Pass'];
        if (txtBr.includes('espn') || txtBr.includes('abc')) plataformasAR.unshift('ESPN / Disney+');
        if (txtBr.includes('prime')) plataformasAR.unshift('Amazon Prime Video');
        if (txtBr.includes('tnt') || txtBr.includes('trutv') || txtBr.includes('max')) plataformasAR.unshift('TNT Sports / Max');

        const canalesTxt = plataformasAR.join(' • ');


        const estadoTxt = st === 'pre' ? '🕒 ' + fecha + ' hs' : (st === 'in' ? '🔴 EN VIVO (' + comp.status?.type?.detail + ')' : '✅ Finalizado (' + fecha + ' hs)');
        infoPartidoHtml = '<div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:10px 15px; margin-bottom:15px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:0.88rem;">' +
            '<span style="color:#4ade80; font-weight:bold;">' + estadoTxt + '</span>' +
            '<span style="color:#cbd5e1;">📺 Transmisión: <strong>' + canalesTxt + '</strong></span>' +
            '</div>';

        const boxDuelo = db.boxscores?.[dueloHoy.id];
        if (boxDuelo) {
            const pc = boxDuelo.pickcenter?.[0];
            const mlHome = pc?.homeTeamOdds?.moneyLine;
            const mlAway = pc?.awayTeamOdds?.moneyLine;
            if (mlHome && mlAway) {
                const impl = (ml) => ml < 0 ? (-ml) / (-ml + 100) : 100 / (ml + 100);
                const rawH = impl(mlHome), rawA = impl(mlAway);
                const pHome = (rawH / (rawH + rawA)) * 100;
                const probA = (a.eq?.id === homeId) ? pHome : (100 - pHome);
                previo = { probA: probA.toFixed(1), probB: (100 - probA).toFixed(1), fuente: '📊 ESPN Odds / Mercado Previo' };
            }

            const wp = boxDuelo.winprobability || [];
            if (wp.length > 0 && st !== 'pre') {
                const ultimo = wp[wp.length - 1];
                const pHomeVivo = parseFloat(ultimo.homeWinPercentage || 0.5) * 100;
                const probAVivo = (a.eq?.id === homeId) ? pHomeVivo : (100 - pHomeVivo);
                enVivo = {
                    probA: probAVivo.toFixed(1),
                    probB: (100 - probAVivo).toFixed(1),
                    fuente: st === 'in' ? '🔴 ESPN Win Probability (EN VIVO)' : '🏁 ESPN Win Probability (Cierre)'
                };
            }
        }
    }

    return { previo, enVivo, infoPartidoHtml };
}

function dibujarBarraProb(a, b, datosProb, colorA, colorB) {
    return '<div style="margin-bottom:14px;">' +
        '<div style="color:#94a3b8; font-size:0.78rem; margin-bottom:6px; font-weight:bold;">' + datosProb.fuente + '</div>' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px; font-size:1.05rem;">' +
            '<span style="display:flex; align-items:center; gap:8px; color:' + colorA + ';">' +
                '<img src="' + (a.eq?.logos?.[0]?.href || '') + '" width="22">' +
                '<strong>' + a.eq?.shortDisplayName + ' ' + datosProb.probA + '%</strong>' +
            '</span>' +
            '<span style="display:flex; align-items:center; gap:8px; color:' + colorB + ';">' +
                '<strong>' + datosProb.probB + '% ' + b.eq?.shortDisplayName + '</strong>' +
                '<img src="' + (b.eq?.logos?.[0]?.href || '') + '" width="22">' +
            '</span>' +
        '</div>' +
        '<div style="width:100%; height:11px; background:#1e293b; border-radius:6px; overflow:hidden; display:flex;">' +
            '<div style="width:' + datosProb.probA + '%; background:' + colorA + '; transition:width 0.4s;"></div>' +
            '<div style="width:' + datosProb.probB + '%; background:' + colorB + '; transition:width 0.4s;"></div>' +
        '</div>' +
    '</div>';
}

function renderComparador() {
    const idA = document.getElementById('compTeamA').value;
    const idB = document.getElementById('compTeamB').value;
    const cont = document.getElementById('comparadorResultado');
    if (!idA || !idB) return;

    const a = obtenerDatosEquipoComp(idA);
    const b = obtenerDatosEquipoComp(idB);
    const duelo = obtenerInfoDueloHoy(a, b);

    const barraVivoHtml = duelo.enVivo
        ? '<div style="border-top:1px solid #334155; padding-top:12px; margin-top:4px;">' + dibujarBarraProb(a, b, duelo.enVivo, '#4ade80', '#f87171') + '</div>'
        : '';

    const bloqueProbabilidades = duelo.infoPartidoHtml +
        '<div class="copa-card" style="margin-bottom:20px; text-align:center;">' +
            dibujarBarraProb(a, b, duelo.previo, '#38bdf8', '#fbbf24') +
            barraVivoHtml +
        '</div>';

    const cardColumna = (d) => {
        const filasQuinteto = d.quinteto.map(j => {
            const nomSafe = j.nombre.replace(/'/g, "\\'");
            return '<tr onclick="abrirPerfilJugador(\'' + (j.id || '') + '\', \'' + nomSafe + '\', \'' + (d.eq?.id || '') + '\')" style="cursor:pointer;" onmouseover="this.style.background=\'#1e293b\'" onmouseout="this.style.background=\'transparent\'">' +
                '<td><strong>' + j.nombre + '</strong></td>' +
                '<td>' + j.pos + '</td>' +
                '<td>' + j.pts.toFixed(1) + '</td>' +
                '<td>' + j.reb.toFixed(1) + '</td>' +
                '<td>' + j.ast.toFixed(1) + '</td>' +
                '<td style="color:#38bdf8;">' + j.tpm.toFixed(1) + '</td>' +
            '</tr>';
        }).join('');

        return '<div class="copa-card" style="margin-bottom:0; border-top: 4px solid #' + (d.eq?.color || '38bdf8') + ';">' +
            '<div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">' +
                '<img src="' + (d.eq?.logos?.[0]?.href || '') + '" width="40">' +
                '<div>' +
                    '<div style="font-size:1.25rem; font-weight:bold; color:#fff;">' + d.eq?.displayName + '</div>' +
                    '<div style="color:#94a3b8; font-size:0.85rem;">Récord: <strong>' + d.record + '</strong> (' + d.posConf + ')</div>' +
                '</div>' +
            '</div>' +
            '<div style="background:#1e293b; padding:10px; border-radius:6px; margin-bottom:15px; font-size:0.85rem; display:flex; justify-content:space-around; text-align:center;">' +
                '<div><div style="color:#94a3b8;">PTS Quinteto</div><strong style="color:#38bdf8; font-size:1.05rem;">' + d.suma.pts.toFixed(1) + '</strong></div>' +
                '<div><div style="color:#94a3b8;">REB</div><strong style="color:#fff; font-size:1.05rem;">' + d.suma.reb.toFixed(1) + '</strong></div>' +
                '<div><div style="color:#94a3b8;">AST</div><strong style="color:#fff; font-size:1.05rem;">' + d.suma.ast.toFixed(1) + '</strong></div>' +
                '<div><div style="color:#94a3b8;">3PM</div><strong style="color:#fbbf24; font-size:1.05rem;">' + d.suma.tpm.toFixed(1) + '</strong></div>' +
            '</div>' +
            '<div style="font-weight:bold; color:' + (d.confirmado ? '#4ade80' : '#cbd5e1') + '; margin-bottom:8px; font-size:0.9rem;">' +
                (d.confirmado ? '✅ Quinteto Confirmado' : '🏀 Quinteto Probable') + (d.fuente || '') +
            '</div>' +
            '<table>' +
                '<thead><tr><th>Jugador</th><th>Pos</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead>' +
                '<tbody>' + filasQuinteto + '</tbody>' +
            '</table>' +
            '<div style="margin-top:15px; font-size:0.85rem;">' +
                '<div style="color:#f87171; font-weight:bold; margin-bottom:4px;">🚑 Bajas (Out):</div>' +
                '<div style="color:#cbd5e1; margin-bottom:8px;">' + (d.bajas.length ? d.bajas.join(' • ') : 'Sin bajas confirmadas') + '</div>' +
                '<div style="color:#fbbf24; font-weight:bold; margin-bottom:4px;">⚠️ En Duda (GTD):</div>' +
                '<div style="color:#cbd5e1;">' + (d.duda.length ? d.duda.join(' • ') : 'Sin jugadores en duda') + '</div>' +
            '</div>' +
        '</div>';
    };

    cont.innerHTML = bloqueProbabilidades + '<div class="dos-columnas">' + cardColumna(a) + cardColumna(b) + '</div>';
}
