function cargarCopa() {
    const cont = document.getElementById('copaContainer');
    const eventos = db.cup_games?.events || [];
    if (!eventos.length) {
        cont.innerHTML = '<p style="color:#94a3b8;">Aún no hay partidos de NBA Cup registrados.</p>';
        return;
    }

    const getLogo = (c) => c.team?.logo || c.team?.logos?.[0]?.href || '';
    const getScore = (c) => parseInt(c.score?.displayValue ?? c.score) || 0;
    const isPost = (ev, comp) => (comp.status?.type?.state || ev.status?.type?.state) === 'post';

    const confEquipo = {};
    (db.standings?.children || []).forEach((conf, idx) => {
        const nombreConf = idx === 0 ? 'East' : 'West';
        (conf.standings?.entries || []).forEach(e => confEquipo[e.team.id] = nombreConf);
    });

    const statsEq = {};
    const rivales = {};
    const h2h = {}; // Guardar ganador directo entre pares de equipos: h2h["id1-id2"] = idGanador
    const cuartosOeste = [], cuartosEste = [], semisOeste = [], semisEste = [];
    const clasificadosReales = new Set();
    let finalPartido = null;

    eventos.forEach(ev => {
        const comp = ev.competitions?.[0];
        if (!comp) return;
        const nota = (comp.notes?.[0]?.headline || '').toLowerCase();
        const [c1, c2] = comp.competitors;
        const id1 = c1.team.id, id2 = c2.team.id;

        if (nota.includes('group')) {
            [c1, c2].forEach(c => {
                if (!statsEq[c.team.id]) {
                    statsEq[c.team.id] = { id: c.team.id, nombre: c.team.shortDisplayName || c.team.displayName, logo: getLogo(c), pj: 0, g: 0, p: 0, pf: 0, pc: 0 };
                    rivales[c.team.id] = new Set();
                }
            });
            rivales[id1].add(id2);
            rivales[id2].add(id1);

            if (isPost(ev, comp)) {
                const s1 = getScore(c1), s2 = getScore(c2);
                const t1 = statsEq[id1], t2 = statsEq[id2];
                t1.pj++; t2.pj++; t1.pf += s1; t1.pc += s2; t2.pf += s2; t2.pc += s1;
                if (s1 > s2) {
                    t1.g++; t2.p++;
                    h2h[`${id1}-${id2}`] = id1; h2h[`${id2}-${id1}`] = id1;
                } else {
                    t2.g++; t1.p++;
                    h2h[`${id1}-${id2}`] = id2; h2h[`${id2}-${id1}`] = id2;
                }
            }
        } else if (nota.includes('quarterfinal')) {
            (confEquipo[id1] === 'West' ? cuartosOeste : cuartosEste).push(ev);
            clasificadosReales.add(id1);
            clasificadosReales.add(id2);
        } else if (nota.includes('semifinal')) {
            (confEquipo[id1] === 'West' ? semisOeste : semisEste).push(ev);
        } else if (nota.includes('championship') || nota.includes('final')) {
            finalPartido = ev;
        }
    });

    const boxPartido = (ev, tituloDefault) => {
        if (!ev) return `<div style="background:#0f172a;border:1px dashed #475569;border-radius:8px;padding:10px;text-align:center;color:#64748b;font-size:0.8rem;">${tituloDefault}<br>Por definir</div>`;
        const comp = ev.competitions[0];
        const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[0];
        const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[1];
        const post = isPost(ev, comp);
        const fecha = new Date(ev.date).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        return `<div style="background:#0f172a;border:1px solid #fbbf24;border-radius:8px;padding:10px;font-size:0.85rem;">
            <div style="color:#fbbf24;font-size:0.72rem;font-weight:bold;margin-bottom:5px;">${post ? 'FINAL' : fecha + ' hs'}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <span style="display:flex;align-items:center;gap:6px;"><img src="${getLogo(away)}" width="18"> ${away.team.shortDisplayName}</span>
                <strong>${post ? getScore(away) : '-'}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="display:flex;align-items:center;gap:6px;"><img src="${getLogo(home)}" width="18"> ${home.team.shortDisplayName}</span>
                <strong>${post ? getScore(home) : '-'}</strong>
            </div>
        </div>`;
    };

    // 1. DIBUJAR LLAVE TIPO BRACKET PROGRESIVA (Cuartos Izquierda -> Semis Centro -> Gran Final Derecha)
    let html = `<div style="grid-column: 1 / -1; margin-bottom:20px;">
        <h3 style="color:#fbbf24; margin-top:0; text-align:center;">🏆 Llave Eliminatoria Emirates NBA Cup</h3>
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:20px; align-items:center; background:#0b0e14; padding:20px; border-radius:10px; border:1px solid #334155;">
            <div style="display:flex; flex-direction:column; gap:24px;">
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="text-align:center;color:#f87171;font-weight:bold;font-size:0.85rem;">OESTE - CUARTOS</div>
                    ${boxPartido(cuartosOeste[0], 'Cuartos Oeste 1')}
                    ${boxPartido(cuartosOeste[1], 'Cuartos Oeste 2')}
                </div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="text-align:center;color:#38bdf8;font-weight:bold;font-size:0.85rem;">ESTE - CUARTOS</div>
                    ${boxPartido(cuartosEste[0], 'Cuartos Este 1')}
                    ${boxPartido(cuartosEste[1], 'Cuartos Este 2')}
                </div>
            </div>
            <div style="display:flex; flex-direction:column; justify-content:space-around; gap:70px;">
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="text-align:center;color:#f87171;font-weight:bold;font-size:0.85rem;">SEMI OESTE</div>
                    ${boxPartido(semisOeste[0], 'Semifinal Oeste')}
                </div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="text-align:center;color:#38bdf8;font-weight:bold;font-size:0.85rem;">SEMI ESTE</div>
                    ${boxPartido(semisEste[0], 'Semifinal Este')}
                </div>
            </div>
            <div style="display:flex; flex-direction:column; justify-content:center; gap:10px;">
                <div style="text-align:center;color:#fbbf24;font-weight:bold;font-size:0.95rem;">🏆 GRAN FINAL</div>
                ${boxPartido(finalPartido, 'Championship')}
            </div>
        </div>
    </div>`;

    // 2. AGRUPAR Y ORDENAR CON DESEMPATE DIRECTO (HEAD-TO-HEAD) + DIFERENCIA DE PUNTOS
    const visitados = new Set();
    const gruposDetectados = [];
    Object.keys(statsEq).forEach(id => {
        if (!visitados.has(id)) {
            const grupo = [];
            const cola = [id];
            visitados.add(id);
            while (cola.length) {
                const curr = cola.shift();
                grupo.push(statsEq[curr]);
                (rivales[curr] || []).forEach(vec => {
                    if (!visitados.has(vec)) { visitados.add(vec); cola.push(vec); }
                });
            }
            gruposDetectados.push(grupo);
        }
    });

    const ordenarGrupoNBA = (lista) => {
        return [...lista].sort((a, b) => {
            if (b.g !== a.g) return b.g - a.g;
            // Contar cuántos equipos del grupo tienen esa misma cantidad de victorias
            const empatados = lista.filter(x => x.g === a.g);
            if (empatados.length === 2) {
                const ganadorDirecto = h2h[`${a.id}-${b.id}`];
                if (ganadorDirecto === a.id) return -1;
                if (ganadorDirecto === b.id) return 1;
            }
            return (b.pf - b.pc) - (a.pf - a.pc);
        });
    };

    const yaHayEliminatorias = clasificadosReales.size >= 8;

        // Identificar mejores segundos parciales (wildcard) si el torneo sigue en fase de grupos
    const wildcardParcial = new Set();
    if (!yaHayEliminatorias) {
        ['East', 'West'].forEach(conf => {
            const segundos = gruposDetectados
                .filter(g => confEquipo[g[0]?.id] === conf)
                .map(g => ordenarGrupoNBA(g)[1])
                .filter(Boolean)
                .sort((a, b) => (b.g !== a.g) ? b.g - a.g : (b.pf - b.pc) - (a.pf - a.pc));
            if (segundos[0]) wildcardParcial.add(segundos[0].id);
        });
    }

    let cE = 1, cW = 1;
    gruposDetectados.sort((a, b) => (confEquipo[a[0]?.id] || '').localeCompare(confEquipo[b[0]?.id] || '')).forEach(grupoRaw => {
        const lista = ordenarGrupoNBA(grupoRaw);
        const esEste = confEquipo[lista[0]?.id] === 'East';
        const titulo = esEste ? `East Group ${['A','B','C'][cE++ - 1] || cE}` : `West Group ${['A','B','C'][cW++ - 1] || cW}`;

        const filas = lista.map((t, i) => {
            const dif = t.pf - t.pc;
            let colorBorde = 'transparent';
            if (yaHayEliminatorias) {
                if (clasificadosReales.has(t.id)) colorBorde = '#22c55e';
            } else {
                if (i === 0) colorBorde = '#3b82f6';
                else if (wildcardParcial.has(t.id)) colorBorde = '#f59e0b';
            }
            return `<tr><td style="border-left: 4px solid ${colorBorde}; padding-left:8px;">${i + 1}</td><td style="display:flex;align-items:center;gap:8px;"><img src="${t.logo}" width="20"> <strong>${t.nombre}</strong></td><td>${t.pj}</td><td>${t.g}</td><td>${t.p}</td><td>${t.pf}</td><td>${t.pc}</td><td><strong>${dif > 0 ? '+' + dif : dif}</strong></td></tr>`;
        }).join('');

        html += `<div class="copa-card" style="margin-bottom:0;">
            <div class="copa-titulo" style="color:#fff;">${titulo}</div>
            <table><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>P</th><th>Pts+</th><th>Pts-</th><th>Dif.</th></tr></thead><tbody>${filas}</tbody></table>
        </div>`;
    });

    // 3. LEYENDA EXPLICATIVA ABAJO DE TODO
    html += `<div style="grid-column: 1 / -1; background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px 16px; display:flex; gap:20px; flex-wrap:wrap; font-size:0.82rem; color:#cbd5e1; margin-top:5px;">
        ${yaHayEliminatorias
            ? `<span style="display:flex; align-items:center; gap:8px;"><span style="width:12px; height:12px; background:#22c55e; border-radius:2px; display:inline-block;"></span> <strong>Clasificado oficial a Cuartos de Final</strong> (3 líderes de grupo + mejor 2° de cada conferencia)</span>`
            : `<span style="display:flex; align-items:center; gap:8px;"><span style="width:12px; height:12px; background:#3b82f6; border-radius:2px; display:inline-block;"></span> Líder de grupo (clasificación directa)</span>
               <span style="display:flex; align-items:center; gap:8px;"><span style="width:12px; height:12px; background:#f59e0b; border-radius:2px; display:inline-block;"></span> Mejor 2° de conferencia (Comodín / Wildcard parcial)</span>`
        }
    </div>`;

    cont.innerHTML = html;
}
