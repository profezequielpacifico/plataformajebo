import React, { useState, useEffect } from 'react';
import { styles } from '../../styles/theme/index.js';
import { Card, CardHeader } from '../../components/ui/Card.js';
import { Table, TableHeader, TableHeaderCell, TableRow, TableCell } from '../../components/ui/Table.js';
import { Badge } from '../../components/ui/Badge.js';
import { Loading } from '../../components/ui/Loading.js';
import teamService from '../../services/teamService.js';
import tournamentService from '../../services/tournamentService.js';
import disciplineService from '../../services/disciplineService.js';
import regionService from '../../services/regionService.js';
import stageService from '../../services/stageService.js';
import stageInstanceService from '../../services/stageInstanceService.js';

const { createElement: h } = React;

const ESTADO_ETAPA_COLOR = {
    'Finalizada': '#16a34a',
    'En Progreso': '#2563eb',
    'Pendiente': '#9ca3af',
    'Cancelada': '#dc2626'
};

const stageButtonStyle = (active) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '999px',
    border: active ? '1px solid #2563eb' : '1px solid #d1d5db',
    backgroundColor: active ? '#2563eb' : '#ffffff',
    color: active ? '#ffffff' : '#374151',
    fontWeight: active ? 600 : 500,
    fontSize: '13px',
    cursor: 'pointer',
    transition: 'all 0.2s'
});

const estadoDotStyle = (estado, active) => ({
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: active ? '#ffffff' : (ESTADO_ETAPA_COLOR[estado] || '#9ca3af')
});

const esNacional = (etapa) => etapa.ambito === 'NACIONAL' || String(etapa.nombre || '').trim().toLowerCase() === 'nacional';

const etapasCandidatas = (etapas) => {
    const porOrdenDesc = etapas.slice().sort((a, b) => (b.orden || 0) - (a.orden || 0));
    return [
        ...porOrdenDesc.filter(e => e.estado === 'En Progreso'),
        ...porOrdenDesc.filter(e => e.estado === 'Finalizada')
    ];
};

const etapaParaMostrar = async (etapas) => {
    for (const etapa of etapasCandidatas(etapas)) {
        const id = String(etapa.id_etapa);
        try {
            const tabla = await stageInstanceService.getTablaEtapa(id);
            if (Array.isArray(tabla?.filas) && tabla.filas.length > 0) return id;
        } catch {
            continue;
        }
    }
    return '';
};

const listaDe = (res) => {
    const data = Array.isArray(res) ? res : (res?.data || res?.rows || []);
    return Array.isArray(data) ? data : [];
};

const tabStyle = (active) => ({
    padding: '10px 20px',
    cursor: 'pointer',
    border: 'none',
    borderBottom: active ? '3px solid #2563eb' : '3px solid transparent',
    backgroundColor: active ? '#eff6ff' : 'transparent',
    color: active ? '#2563eb' : '#6b7280',
    fontWeight: active ? 600 : 400,
    fontSize: '14px',
    transition: 'all 0.2s'
});

export function StandingsPage() {
    const [activeTab, setActiveTab] = useState('posiciones');
    const [selectedTournament, setSelectedTournament] = useState('');
    const [selectedDiscipline, setSelectedDiscipline] = useState('');
    const [selectedRegion, setSelectedRegion] = useState('');
    const [standingsData, setStandingsData] = useState([]);
    const [qualified, setQualified] = useState([]);
    const [loading, setLoading] = useState(false);
    const [stages, setStages] = useState([]);
    const [selectedStage, setSelectedStage] = useState('');
    const [selectedZone, setSelectedZone] = useState('');
    const [stageTable, setStageTable] = useState(null);

    const [tournaments, setTournaments] = useState([]);
    const [disciplines, setDisciplines] = useState([]);
    const [regions, setRegions] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [tournamentsRes, disciplinesRes, regionsRes] = await Promise.all([
                    tournamentService.getAll(1, 100).catch(() => []),
                    disciplineService.getAll().catch(() => []),
                    regionService.getAll().catch(() => [])
                ]);

                const tournamentList = Array.isArray(tournamentsRes) ? tournamentsRes : (tournamentsRes?.data || tournamentsRes?.rows || []);
                const disciplineList = Array.isArray(disciplinesRes) ? disciplinesRes : (disciplinesRes?.data || disciplinesRes?.rows || []);
                const regionList = Array.isArray(regionsRes) ? regionsRes : (regionsRes?.data || regionsRes?.rows || []);

                setTournaments(tournamentList.map(t => ({ value: String(t.id || t.id_torneo), label: t.nombre || t.name })));
                setDisciplines(disciplineList.map(d => ({ value: String(d.id || d.id_disciplina), label: d.nombre || d.name })));
                setRegions(regionList.map(r => ({ value: String(r.id || r.id_region), label: r.nombre || r.name })));
            } catch (error) {
                console.error("Error fetching initial data", error);
            }
        };
        fetchData();
    }, []);

    const cambiarTorneo = (valor) => {
        setSelectedTournament(valor);
        setSelectedStage('');
        setSelectedZone('');
        setStageTable(null);
        setStages([]);
    };

    const elegirEtapa = (valor) => {
        setSelectedStage(valor);
        setSelectedZone('');
    };

    useEffect(() => {
        if (!selectedTournament) return;
        let vigente = true;
        stageService.getAll({ id_torneo: selectedTournament })
            .then(async res => {
                const propias = listaDe(res).filter(e => String(e.id_torneo) === String(selectedTournament) && !esNacional(e));
                if (!vigente) return;
                setStages(propias.slice().sort((a, b) => (a.orden || 0) - (b.orden || 0)));
                const elegida = await etapaParaMostrar(propias);
                if (vigente) setSelectedStage(actual => actual || elegida);
            })
            .catch(err => {
                console.error('Error fetching stages', err);
                setStages([]);
            });
        return () => { vigente = false; };
    }, [selectedTournament]);

    const fetchStageTable = async () => {
        try {
            setLoading(true);
            const res = await stageInstanceService.getTablaEtapa(selectedStage);
            setStageTable({ ...res, filas: Array.isArray(res?.filas) ? res.filas : [] });
        } catch (error) {
            console.error('Error fetching stage table', error);
            setStageTable({ filas: [], instancias: 0, error: true });
        }
        setLoading(false);
    };

    const fetchStandings = async () => {
        try {
            setLoading(true);
            const params = { limit: 100, include_cerradas: 'true' };
            if (selectedTournament) params.id_torneo = selectedTournament;
            if (selectedDiscipline) params.id_disciplina = selectedDiscipline;
            if (selectedRegion) params.id_region = selectedRegion;

            const list = [];
            for (let page = 1; ; page++) {
                const res = await teamService.getEnrolled({ ...params, page });
                const lote = Array.isArray(res) ? res : (res?.data || res?.rows || []);
                list.push(...lote);
                const totalPages = res?.pagination?.totalPages || 1;
                if (Array.isArray(res) || page >= totalPages || lote.length === 0) break;
            }
            setStandingsData(list);
        } catch (error) {
            console.error("Error fetching standings", error);
            setStandingsData([]);
        }
        setLoading(false);
    };

    const fetchQualified = async () => {
        if (!selectedTournament) {
            setQualified([]);
            return;
        }
        try {
            setLoading(true);
            const res = await tournamentService.getQualified(selectedTournament);
            const data = res?.data || res || [];
            setQualified(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("Error fetching qualified:", error);
            setQualified([]);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (selectedStage) {
            fetchStageTable();
        } else if (activeTab === 'posiciones') {
            fetchStandings();
        } else {
            fetchQualified();
        }
    }, [selectedTournament, selectedDiscipline, selectedRegion, activeTab, selectedStage]);

    const renderStageSelector = () => {
        if (!selectedTournament) {
            return h('div', { style: { padding: '0 16px 16px', fontSize: '13px', color: '#9ca3af' } },
                'Elegí un torneo para ver sus etapas'
            );
        }
        if (stages.length === 0) return null;
        const opciones = [{ id_etapa: '', nombre: 'General' }, ...stages];
        return h('div', {
            role: 'group',
            'aria-label': 'Etapa del torneo',
            style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '0 16px 16px' }
        },
            h('span', { style: { fontSize: '13px', fontWeight: 600, color: '#374151', marginRight: '4px' } }, 'Etapa:'),
            opciones.map(etapa => {
                const valor = String(etapa.id_etapa);
                const active = selectedStage === valor;
                return h('button', {
                    key: valor || 'general',
                    type: 'button',
                    'aria-pressed': active,
                    title: etapa.estado ? `${etapa.nombre} — ${etapa.estado}` : 'Acumulado de todo el torneo',
                    style: stageButtonStyle(active),
                    onClick: () => elegirEtapa(valor)
                },
                    etapa.estado ? h('span', { style: estadoDotStyle(etapa.estado, active) }) : null,
                    etapa.nombre,
                    etapa.estado ? h('span', { style: { fontSize: '11px', opacity: 0.8 } }, etapa.estado) : null
                );
            })
        );
    };

    const zonasDeLaEtapa = () => {
        const vistas = new Map();
        for (const f of stageTable?.filas || []) {
            if (!vistas.has(f.id_etapa_instancia)) {
                vistas.set(f.id_etapa_instancia, { id: String(f.id_etapa_instancia), nombre: f.instancia_nombre, estado: f.instancia_estado });
            }
        }
        return [...vistas.values()].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es', { numeric: true }));
    };

    const renderZoneSelector = () => {
        if (!selectedStage || loading || !stageTable) return null;
        const zonas = zonasDeLaEtapa();
        if (zonas.length < 2) return null;
        const opciones = [{ id: '', nombre: 'Todas' }, ...zonas];
        return h('div', {
            role: 'group',
            'aria-label': 'Zona de la etapa',
            style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '0 16px 16px' }
        },
            h('span', { style: { fontSize: '13px', fontWeight: 600, color: '#374151', marginRight: '4px' } }, 'Zona:'),
            opciones.map(zona => {
                const active = selectedZone === zona.id;
                return h('button', {
                    key: zona.id || 'todas',
                    type: 'button',
                    'aria-pressed': active,
                    title: zona.estado ? `${zona.nombre} — ${zona.estado}` : 'Todas las zonas de la etapa',
                    style: stageButtonStyle(active),
                    onClick: () => setSelectedZone(zona.id)
                },
                    zona.estado ? h('span', { style: estadoDotStyle(zona.estado, active) }) : null,
                    zona.nombre
                );
            })
        );
    };

    const filasDeEtapa = () => {
        const filas = stageTable?.filas || [];
        if (!selectedRegion) return filas;
        return filas.filter(f => String(f.id_region) === String(selectedRegion));
    };

    const mensajeEtapaVacia = () => {
        if (stageTable?.error) return 'No se pudo cargar la etapa';
        if (!stageTable?.instancias) return 'Esta etapa todavía no tiene equipos asignados';
        return activeTab === 'clasificados'
            ? 'Todavía no hay equipos clasificados en esta etapa'
            : 'No hay equipos de esta etapa para los filtros seleccionados';
    };

    const renderEtapa = () => {
        if (loading || !stageTable) return h(Loading, { message: 'Cargando etapa...' });
        const evaluacion = stageTable.etapa?.modalidad === 'EVALUACION';
        const todas = filasDeEtapa();
        const filas = activeTab === 'clasificados' ? todas.filter(f => f.clasificado) : todas;
        const columnas = evaluacion
            ? ['Pos', 'Equipo', 'Región', 'Institución', 'Presentaciones', 'Puntaje', 'Estado']
            : ['Pos', 'Equipo', 'Región', 'Institución', 'Pts', 'PJ', 'PG', 'PE', 'PP', 'GF', 'GC', 'Estado'];

        const celdas = (f) => evaluacion
            ? [
                h(TableCell, { key: 'pr' }, String(f.presentaciones || 0)),
                h(TableCell, { key: 'pu', style: { fontWeight: 700, color: '#2563eb' } }, f.puntaje_promedio != null ? String(f.puntaje_promedio) : '-')
            ]
            : [
                h(TableCell, { key: 'pts', style: { fontWeight: 700, color: '#2563eb' } }, String(f.puntos || 0)),
                ...['pj', 'pg', 'pe', 'pp', 'gf', 'gc'].map(c => h(TableCell, { key: c }, String(f[c] || 0)))
            ];

        const vacio = (mensaje) => h(Table, null,
            h(TableHeader, null, columnas.map(c => h(TableHeaderCell, { key: c }, c))),
            h('tbody', null,
                h(TableRow, null,
                    h(TableCell, { colSpan: columnas.length, style: { textAlign: 'center', color: '#9ca3af', padding: '24px' } }, mensaje)
                )
            )
        );

        const zonas = zonasDeLaEtapa().filter(z => !selectedZone || z.id === selectedZone);
        if (zonas.length === 0) return vacio(mensajeEtapaVacia());

        const paneles = zonas
            .map(zona => ({ zona, propias: filas.filter(f => String(f.id_etapa_instancia) === zona.id) }))
            .filter(({ propias }) => selectedZone || propias.length > 0);
        if (paneles.length === 0) return vacio(mensajeEtapaVacia());

        return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '0 16px 16px' } },
            paneles.map(({ zona, propias }) => {
                const delaZona = (stageTable.filas || []).filter(f => String(f.id_etapa_instancia) === zona.id);
                const clasificados = delaZona.filter(f => f.clasificado).length;
                const jugados = evaluacion
                    ? delaZona.reduce((t, f) => t + Number(f.presentaciones || 0), 0)
                    : Math.round(delaZona.reduce((t, f) => t + Number(f.pj || 0), 0) / 2);
                return h('section', {
                    key: zona.id,
                    'aria-label': zona.nombre,
                    style: { border: '1px solid #e5e7eb', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }
                },
                    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '12px 16px', backgroundColor: '#f9fafb', borderBottom: '1px solid #e5e7eb' } },
                        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
                            h('strong', { style: { fontSize: '15px', color: '#111827' } }, zona.nombre),
                            h(Badge, { variant: zona.estado === 'Finalizada' ? 'blue' : 'yellow' }, zona.estado || 'Pendiente')
                        ),
                        h('div', { style: { fontSize: '13px', color: '#6b7280' } },
                            `${delaZona.length} equipos · ${clasificados} clasificados · ${jugados} ${evaluacion ? 'presentaciones' : 'partidos jugados'}`
                        )
                    ),
                    propias.length === 0
                        ? vacio(activeTab === 'clasificados' ? 'Todavía no hay equipos clasificados en esta zona' : 'No hay equipos de esta zona para los filtros seleccionados')
                        : h(Table, null,
                            h(TableHeader, null, columnas.map(c => h(TableHeaderCell, { key: c }, c))),
                            h('tbody', null,
                                propias.map(f =>
                                    h(TableRow, { key: `${f.id_etapa_instancia}-${f.id_equipo}` },
                                        h(TableCell, null, f.posicion != null ? String(f.posicion) : '-'),
                                        h(TableCell, { style: { fontWeight: 500 } }, f.equipo_nombre),
                                        h(TableCell, null, f.region_nombre || '-'),
                                        h(TableCell, null, f.institucion_nombre || '-'),
                                        ...celdas(f),
                                        h(TableCell, null,
                                            f.clasificado
                                                ? h(Badge, { variant: 'green' }, 'Clasificado')
                                                : (f.instancia_estado === 'Finalizada' ? '-' : h(Badge, { variant: 'yellow' }, 'En juego'))
                                        )
                                    )
                                )
                            )
                        )
                );
            })
        );
    };

    const renderFilters = () =>
        h('div', { style: { display: 'flex', gap: '16px', marginBottom: '20px', padding: '16px', flexWrap: 'wrap' } },
            h('div', { style: { ...styles.formGroup, marginBottom: 0, flex: '1 1 200px', maxWidth: '320px' } },
                h('label', { style: styles.formLabel }, 'Deporte'),
                h('select', {
                    value: selectedDiscipline,
                    onChange: (e) => setSelectedDiscipline(e.target.value),
                    style: { ...styles.formSelect, width: '100%' }
                },
                    h('option', { value: '' }, 'Todos los deportes'),
                    disciplines.map(d => h('option', { key: d.value, value: d.value }, d.label))
                )
            ),
            h('div', { style: { ...styles.formGroup, marginBottom: 0, flex: '1 1 200px', maxWidth: '320px' } },
                h('label', { style: styles.formLabel }, 'Torneo'),
                h('select', {
                    value: selectedTournament,
                    onChange: (e) => cambiarTorneo(e.target.value),
                    style: { ...styles.formSelect, width: '100%' }
                },
                    h('option', { value: '' }, 'Todos los torneos'),
                    tournaments.map(t => h('option', { key: t.value, value: t.value }, t.label))
                )
            ),
            h('div', { style: { ...styles.formGroup, marginBottom: 0, flex: '1 1 200px', maxWidth: '320px' } },
                h('label', { style: styles.formLabel }, 'Región'),
                h('select', {
                    value: selectedRegion,
                    onChange: (e) => setSelectedRegion(e.target.value),
                    style: { ...styles.formSelect, width: '100%' }
                },
                    h('option', { value: '' }, 'Todas las regiones'),
                    regions.map(r => h('option', { key: r.value, value: r.value }, r.label))
                )
            )
        );

    const renderPosiciones = () =>
        loading
            ? h(Loading, { message: 'Cargando clasificación...' })
            : h(Table, null,
                h(TableHeader, null,
                    h(TableHeaderCell, null, 'Equipo'),
                    h(TableHeaderCell, null, 'Deporte'),
                    h(TableHeaderCell, null, 'Región'),
                    h(TableHeaderCell, null, 'Institución'),
                    h(TableHeaderCell, null, 'Torneo'),
                    h(TableHeaderCell, null, 'Pts'),
                    h(TableHeaderCell, null, 'PJ'),
                    h(TableHeaderCell, null, 'PG'),
                    h(TableHeaderCell, null, 'PE'),
                    h(TableHeaderCell, null, 'PP'),
                    h(TableHeaderCell, null, 'GF'),
                    h(TableHeaderCell, null, 'GC'),
                    h(TableHeaderCell, null, 'Estado')
                ),
                h('tbody', null,
                    standingsData.length === 0
                        ? h(TableRow, null,
                            h(TableCell, { colSpan: 13, style: { textAlign: 'center', color: '#9ca3af', padding: '24px' } },
                                'No hay equipos inscriptos para los filtros seleccionados'
                            )
                        )
                        : standingsData
                            .sort((a, b) => (b.puntos || 0) - (a.puntos || 0))
                            .map(item =>
                                h(TableRow, { key: item.id_posicion },
                                    h(TableCell, { style: { fontWeight: 500 } }, item.equipo_nombre),
                                    h(TableCell, null, item.disciplina_nombre),
                                    h(TableCell, null, item.region_nombre || '-'),
                                    h(TableCell, null, item.institucion_nombre || '-'),
                                    h(TableCell, null, item.torneo_nombre),
                                    h(TableCell, { style: { fontWeight: 700, color: '#2563eb' } }, String(item.puntos || 0)),
                                    h(TableCell, null, String(item.pj || 0)),
                                    h(TableCell, null, String(item.pg || 0)),
                                    h(TableCell, null, String(item.pe || 0)),
                                    h(TableCell, null, String(item.pp || 0)),
                                    h(TableCell, null, String(item.gf || 0)),
                                    h(TableCell, null, String(item.gc || 0)),
                                    h(TableCell, null,
                                        h(Badge, { variant: 'blue' }, item.estado_torneo || 'Programado')
                                    )
                                )
                            )
                )
            );

    const renderClasificados = () => {
        if (!selectedTournament) {
            return h('div', { style: { textAlign: 'center', color: '#9ca3af', padding: '40px' } },
                'Seleccione un torneo para ver los equipos clasificados'
            );
        }
        if (loading) return h(Loading, { message: 'Cargando clasificados...' });

        return h(Table, null,
            h(TableHeader, null,
                h(TableHeaderCell, null, 'Equipo'),
                h(TableHeaderCell, null, 'PJ'),
                h(TableHeaderCell, null, 'PG'),
                h(TableHeaderCell, null, 'Puntos')
            ),
            h('tbody', null,
                qualified.length === 0
                    ? h(TableRow, null,
                        h(TableCell, { colSpan: 4, style: { textAlign: 'center', color: '#9ca3af', padding: '24px' } },
                            'No hay equipos clasificados para este torneo'
                        )
                    )
                    : qualified.map((equipo, index) =>
                        h(TableRow, { key: index },
                            h(TableCell, { style: { fontWeight: 500 } }, equipo.equipo_nombre || equipo.nombre || '-'),
                            h(TableCell, null, String(equipo.pj || 0)),
                            h(TableCell, null, String(equipo.pg || 0)),
                            h(TableCell, { style: { fontWeight: 700, color: '#16a34a' } }, String(equipo.puntos || 0))
                        )
                    )
            )
        );
    };

    return h(Card, null,
        h(CardHeader, { title: 'Clasificación' }),
        h('div', { style: { display: 'flex', borderBottom: '1px solid #e5e7eb', padding: '0 16px' } },
            h('button', { style: tabStyle(activeTab === 'posiciones'), onClick: () => setActiveTab('posiciones') }, 'Posiciones'),
            h('button', { style: tabStyle(activeTab === 'clasificados'), onClick: () => setActiveTab('clasificados') }, 'Clasificados')
        ),
        renderFilters(),
        renderStageSelector(),
        renderZoneSelector(),
        selectedStage
            ? renderEtapa()
            : (activeTab === 'posiciones' ? renderPosiciones() : renderClasificados())
    );
}

export default StandingsPage;
