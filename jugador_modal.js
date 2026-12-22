let jugadorActualId = null;
let metricaActual = 'pts';

function abrirPerfilJugador(playerId, nombreJugador, teamId) {
    jugadorActualId = playerId;
    metricaActual = 'pts';
    const modal = document.getElementById('modalBoxScore');
    modal.style.display = 'block';
    renderPerfilJugador(nombreJugador, teamId);
}

function cambiarMetricaJugador(metrica, nombreJugador, teamId) {
    metricaActual = metrica;
    renderPerfilJugador(nombreJugador, teamId);
}

function renderPerfilJugador(nombreJugador, teamId) {
    const cont = document.getElementById('boxScoreContenido');
    const logs = db.gamelogs?.[jugadorActualId] || [];
    const eq = listaEquipos.find(e => e.id === teamId);
    const logoEq = eq?.logos?.[0]?.href || '';

    if (!logs.length) {
        cont.innerHTML = `<h3 style="color:#fff;">${nombreJugador}</h3>
            <p style="color:#94a3b8;">Aún no hay partidos recientes registrados para este jugador.</p>`;
        return;
    }

    const cfg = {
        pts: { label: 'Puntos (PTS)', emoji: '🔥', color: '#22c55e' },
        reb: { label: 'Rebotes (REB)', emoji: '💪', color: '#38bdf8' },
        ast: { label: 'Asistencias (AST)', emoji: '🤝', color: '#fbbf24' },
        tpm: { label: 'Triples (3PM)', emoji: '🏹', color: '#a855f7' }
    }[metricaActual];

    const valores = logs.map(g => g[metricaActual]);
    const maxVal = Math.max(...valores, 1);
    const prom = (valores.reduce((a, b) => a + b, 0) / valores.length).toFixed(1);

    const botones = ['pts', 'reb', 'ast', 'tpm'].map(k => {
        const nombres = { pts: '🔥 Puntos', reb: '💪 Rebotes', ast: '🤝 Asistencias', tpm: '🏹 Triples' };
        const activo = metricaActual === k;
        return `<button onclick="cambiarMetricaJugador('${k}', '${nombreJugador.replace(/'/g, "\\'")}', '${teamId}')" 
            style="background:${activo ? cfg.color : '#0f172a'}; color:${activo ? '#0f172a' : '#cbd5e1'}; border:1px solid ${activo ? cfg.color : '#334155'}; border-radius:20px; padding:6px 14px; font-weight:bold; font-size:0.82rem; cursor:pointer;">
            ${nombres[k]}
        </button>`;
    }).join('');

    // Construir barras verticales estilo Scout Picks
    const barrasHtml = logs.map(g => {
        const val = g[metricaActual];
        const alturaPct = Math.max(8, Math.round((val / maxVal) * 100));
        const fechaCorta = new Date(g.d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
        return `<div style="flex:1; min-width:44px; display:flex; flex-direction:column; align-items:center; justify-content:flex-end;">
            <strong style="color:#fff; font-size:0.85rem; margin-bottom:4px;">${val}</strong>
            <div style="width:100%; height:130px; display:flex; align-items:flex-end; justify-content:center;">
                <div style="width:65%; height:${alturaPct}%; background:${cfg.color}; border-radius:5px 5px 0 0; transition:height 0.3s;"></div>
            </div>
            <div style="margin-top:6px; text-align:center;">
                ${g.l ? `<img src="${g.l}" width="18" height="18"><br>` : `<span style="font-size:0.7rem;color:#cbd5e1;">${g.r}</span><br>`}
                <span style="font-size:0.72rem;" title="${g.h ? 'Local' : 'Visitante'}">${g.h ? '🏠' : '✈️'}</span><br>
                <span style="color:#64748b; font-size:0.68rem;">${fechaCorta}</span>
            </div>
        </div>`;
    }).join('');

    // Tabla de los ultimos 10 juegos (del mas reciente al mas viejo)
    const filasTabla = [...logs].reverse().map(g => {
        const fecha = new Date(g.d).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
        return `<tr>
            <td>${fecha}</td>
            <td style="display:flex; align-items:center; gap:6px;">
                ${g.l ? `<img src="${g.l}" width="18">` : ''}
                <span>${g.h ? 'vs' : '@'} <strong>${g.r}</strong></span>
            </td>
            <td style="color:#94a3b8;">${g.min}'</td>
            <td><strong style="color:#4ade80;">${g.pts}</strong></td>
            <td>${g.reb}</td>
            <td>${g.ast}</td>
            <td style="color:#38bdf8;">${g.tpm}</td>
        </tr>`;
    }).join('');

    cont.innerHTML = `
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            ${logoEq ? `<img src="${logoEq}" width="36">` : ''}
            <div>
                <h2 style="margin:0; color:#fff;">${nombreJugador}</h2>
                <div style="color:#94a3b8; font-size:0.85rem;">Rendimiento en los últimos ${logs.length} partidos</div>
            </div>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:15px;">${botones}</div>

        <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:15px; margin-bottom:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span style="color:${cfg.color}; font-weight:bold; font-size:0.95rem;">${cfg.emoji} ${cfg.label}</span>
                <span style="color:#cbd5e1; font-size:0.85rem;">Promedio Últ. ${logs.length}: <strong style="color:#fff; font-size:1rem;">${prom}</strong></span>
            </div>
            <div style="display:flex; gap:6px; overflow-x:auto; padding-top:6px;">
                ${barrasHtml}
            </div>
        </div>

        <div style="overflow-x:auto;">
            <table>
                <thead><tr><th>Fecha</th><th>Rival</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead>
                <tbody>${filasTabla}</tbody>
            </table>
        </div>
    `;
}
