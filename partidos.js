function cerrarBoxScore() {
    document.getElementById('modalBoxScore').style.display = 'none';
}

async function abrirBoxScore(eventId) {
    const modal = document.getElementById('modalBoxScore');
    const cont = document.getElementById('boxScoreContenido');
    modal.style.display = 'block';
    cont.innerHTML = '<h3 style="color:#38bdf8; text-align:center;">⏳ Descargando planilla en vivo...</h3>';

    const urlESPN = `https://espn.com{eventId}`;
    let data = null;

    // Intentar directo y con respaldo proxy por si el navegador bloquea CORS
    for (let u of [urlESPN, `https://corsproxy.io{encodeURIComponent(urlESPN)}`]) {
        try {
            const res = await fetch(u);
            if (res.ok) { data = await res.json(); break; }
        } catch (e) {}
    }

    if (!data || !data.boxscore) {
        cont.innerHTML = '<p style="color:#f87171;">No se pudo cargar la planilla de este partido todavía.</p>';
        return;
    }

    const equiposBox = data.boxscore.players || [];
    if (!equiposBox.length) {
        cont.innerHTML = '<p style="color:#94a3b8; text-align:center;">La planilla oficial de este partido aún no está disponible (se habilita ~30 min antes del inicio).</p>';
        return;
    }

    let html = `<h2 style="margin-top:0; color:#fbbf24;">📋 Planilla del Partido (Box Score)</h2>
                <p style="color:#94a3b8; font-size:0.85rem; margin-top:-10px;">⭐ = Titular confirmado en planilla</p>`;

    equiposBox.forEach(eqBox => {
        const eq = eqBox.team;
        const statGroup = eqBox.statistics?.[0];
        if (!statGroup) return;

        const keys = statGroup.names || [];
        const iMin = keys.indexOf('MIN');
        const iPts = keys.indexOf('PTS');
        const iReb = keys.indexOf('REB');
        const iAst = keys.indexOf('AST');
        const i3Pt = keys.indexOf('3PT');
        const iFg  = keys.indexOf('FG');

        let filas = '';
        (statGroup.athletes || []).forEach(ath => {
            if (ath.didNotPlay) return;
            const st = ath.stats || [];
            const esTitular = ath.starter ? '⭐ ' : '';
            filas += `<tr>
                <td><strong>${esTitular}${ath.athlete.displayName}</strong> <span style="color:#64748b;font-size:0.75rem;">${ath.athlete.position?.abbreviation || ''}</span></td>
                <td>${st[iMin] || '0'}</td>
                <td><strong>${st[iPts] || '0'}</strong></td>
                <td>${st[iReb] || '0'}</td>
                <td>${st[iAst] || '0'}</td>
                <td style="color:#38bdf8;">${st[i3Pt] || '0-0'}</td>
                <td>${st[iFg] || '0-0'}</td>
            </tr>`;
        });

        html += `<div style="margin-top:20px; background:#0f172a; padding:15px; border-radius:8px; border:1px solid #334155;">
            <h3 style="margin:0 0 10px 0; display:flex; align-items:center; gap:8px; color:#fff;">
                <img src="${eq.logo}" width="24"> ${eq.displayName}
            </h3>
            <div style="overflow-x:auto;">
                <table>
                    <thead><tr><th>Jugador</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>3PT</th><th>TC</th></tr></thead>
                    <tbody>${filas || '<tr><td colspan="7" style="color:#64748b;">Sin minutos registrados aún</td></tr>'}</tbody>
                </table>
            </div>
        </div>`;
    });

    cont.innerHTML = html;
}

function cargarPartidos() {
    const cont = document.getElementById('partidosContainer');
    const enVivoHoy = db.scoreboard?.events || [];
    const semana = db.week_games?.events || [];
    
    const mapa = new Map();
    semana.forEach(ev => mapa.set(ev.id, ev));
    enVivoHoy.forEach(ev => mapa.set(ev.id, ev));
    const eventos = Array.from(mapa.values());

    if (!eventos.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">No hay partidos cargados.</p>';
        return;
    }

    const hoyStr = new Date().toLocaleDateString('es-AR');
    const delDia = [], futuros = [], anteriores = [];

    eventos.forEach(ev => {
        const comp = ev.competitions?.[0];
        const state = comp?.status?.type?.state || ev.status?.type?.state || 'pre';
        const fechaEvStr = new Date(ev.date).toLocaleDateString('es-AR');

        if (state === 'in' || fechaEvStr === hoyStr) {
            delDia.push(ev);
        } else if (state === 'pre') {
            futuros.push(ev);
        } else {
            anteriores.push(ev);
        }
    });

    delDia.sort((a, b) => new Date(a.date) - new Date(b.date));
    futuros.sort((a, b) => new Date(a.date) - new Date(b.date));
    anteriores.sort((a, b) => new Date(b.date) - new Date(a.date));

    const getLogo = (c) => c.team?.logo || c.team?.logos?.[0]?.href || '';
    const getScore = (c) => c.score?.displayValue ?? c.score ?? '-';

    const renderBloque = (titulo, colorTitulo, lista) => {
        if (!lista.length) return '';
        let cards = lista.map(ev => {
            const comp = ev.competitions[0];
            const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[0];
            const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[1];
            const state = comp.status?.type?.state || ev.status?.type?.state || 'pre';
            const fecha = new Date(ev.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            const info = state === 'pre' ? `${fecha} hs` : (comp.status?.type?.detail || ev.status?.type?.detail || 'Finalizado');
            const colorInfo = state === 'in' ? '#4ade80' : (state === 'pre' ? '#38bdf8' : '#94a3b8');
            const sA = parseInt(getScore(away)) || 0, sH = parseInt(getScore(home)) || 0;
            const winAway = state === 'post' && sA > sH;
            const winHome = state === 'post' && sH > sA;

            return `<div class="copa-card" onclick="abrirBoxScore('${ev.id}')" style="margin-bottom:0; cursor:pointer; transition:transform 0.15s;" onmouseover="this.style.borderColor='#38bdf8'" onmouseout="this.style.borderColor='#334155'">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="color:${colorInfo}; font-size:0.8rem; font-weight:bold;">${state === 'in' ? '🔴 ' : ''}${info}</span>
                    <span style="font-size:0.72rem; color:#64748b;">📋 Ver planilla</span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; color:${winAway ? '#4ade80' : '#fff'};">
                    <span style="display:flex; align-items:center; gap:8px;"><img src="${getLogo(away)}" width="22"> <strong>${away.team.shortDisplayName || away.team.displayName}</strong></span>
                    <strong style="font-size:1.05rem;">${state === 'pre' ? '-' : getScore(away)}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; color:${winHome ? '#4ade80' : '#fff'};">
                    <span style="display:flex; align-items:center; gap:8px;"><img src="${getLogo(home)}" width="22"> <strong>${home.team.shortDisplayName || home.team.displayName}</strong></span>
                    <strong style="font-size:1.05rem;">${state === 'pre' ? '-' : getScore(home)}</strong>
                </div>
            </div>`;
        }).join('');

        return `<h3 style="color:${colorTitulo}; margin-top:20px; margin-bottom:12px;">${titulo}</h3>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:15px; margin-bottom:25px;">${cards}</div>`;
    };

    cont.innerHTML =
        renderBloque('🔥 Partidos de Hoy / En Vivo', '#4ade80', delDia) +
        renderBloque('⏭️ Próximos Partidos', '#38bdf8', futuros) +
        renderBloque('✅ Resultados Anteriores', '#94a3b8', anteriores);
}
