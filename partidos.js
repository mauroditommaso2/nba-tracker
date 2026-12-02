function cargarPartidos() {
    const cont = document.getElementById('partidosContainer');
    const enVivoHoy = db.scoreboard?.events || [];
    const semana = db.week_games?.events || [];
    
    // Combinar partidos de la semana con los del scoreboard en vivo de hoy (priorizando los en vivo)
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

            return `<div class="copa-card" style="margin-bottom:0;">
                <div style="color:${colorInfo}; font-size:0.8rem; font-weight:bold; margin-bottom:8px;">${state === 'in' ? '🔴 ' : ''}${info}</div>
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
