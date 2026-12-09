import React, { useState, useEffect } from 'react';
import { styles } from '../../styles/theme/index.js';
import { Card, CardHeader } from '../../components/ui/Card.js';
import tournamentService from '../../services/tournamentService.js';
import stageService from '../../services/stageService.js';
import regionService from '../../services/regionService.js';
import stageInstanceService from '../../services/stageInstanceService.js';
import { esEtapaNacional } from './etapaReglas.js';

const { createElement: h } = React;

const NOMBRES_ZONA = ['Zona A', 'Zona B', 'Zona C', 'Zona D', 'Zona E'];

const PRESET_RINGO = [[1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24], [5, 10, 15, 20, 25]];
const PRESET_FUTBOL_HANDBALL = [[1, 9, 12, 20, 23], [2, 10, 13, 16, 24], [3, 6, 14, 17, 25], [4, 7, 15, 18, 21], [5, 8, 11, 19, 22]];
const PRESET_VOLEY = [[1, 11, 15, 19, 23], [2, 7, 16, 20, 24], [3, 8, 12, 21, 25], [4, 9, 13, 17, 6], [5, 10, 14, 18, 22]];

const PRESETS = [
    { clave: 'ringo', etiqueta: 'Ringo', zonas: PRESET_RINGO },
    { clave: 'futbol', etiqueta: 'Fútbol', zonas: PRESET_FUTBOL_HANDBALL },
    { clave: 'handball', etiqueta: 'Handball', zonas: PRESET_FUTBOL_HANDBALL },
    { clave: 'voley', etiqueta: 'Vóley', zonas: PRESET_VOLEY }
];

const normalizar = (texto) => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const presetDeDisciplina = (nombreDisciplina) => {
    const nombre = normalizar(nombreDisciplina);
    return PRESETS.find(p => nombre.includes(p.clave)) || null;
};

export const MODALIDAD_ROUND_ROBIN = 'ROUND_ROBIN';

export const modalidadDeTorneo = (torneo) => torneo?.modalidad || MODALIDAD_ROUND_ROBIN;

export const presetDeTorneo = (torneo) =>
    modalidadDeTorneo(torneo) === MODALIDAD_ROUND_ROBIN ? presetDeDisciplina(torneo?.disciplina_nombre) : null;

export const numeroDeRegion = (region) => {
    const coincidencia = String(region?.nombre || '').match(/(\d+)/);
    return coincidencia ? Number(coincidencia[1]) : null;
};

const lista = (res) => {
    const data = res?.data ?? res;
    return Array.isArray(data) ? data : [];
};

const plural = (n, uno, varios) => `${n} ${Number(n) === 1 ? uno : varios}`;

const zonasDePreset = (preset, regiones) => {
    const porNumero = new Map(regiones.map(r => [numeroDeRegion(r), r.id_region]));
    return NOMBRES_ZONA.map((nombre, i) => ({
        nombre,
        regiones: preset.zonas[i].map(n => porNumero.get(n)).filter(Boolean)
    }));
};

const zonasVacias = () => NOMBRES_ZONA.map(nombre => ({ nombre, regiones: [] }));

const chipStyle = (estado) => {
    const base = {
        minWidth: '42px',
        padding: '6px 8px',
        borderRadius: '6px',
        fontSize: '13px',
        fontWeight: 600,
        cursor: 'pointer',
        border: '1px solid #d1d5db',
        backgroundColor: '#ffffff',
        color: '#374151'
    };
    if (estado === 'elegida') return { ...base, backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' };
    if (estado === 'ocupada') return { ...base, backgroundColor: '#f3f4f6', color: '#9ca3af', cursor: 'not-allowed' };
    return base;
};

const botonSecundario = {
    padding: '8px 14px',
    borderRadius: '6px',
    border: '1px solid #d1d5db',
    backgroundColor: '#ffffff',
    color: '#374151',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer'
};

function useDatosBase(setTorneos, setRegiones) {
    useEffect(() => {
        tournamentService.getAll(1, 100)
            .then(res => setTorneos(lista(res)))
            .catch(err => console.error(err));
        regionService.getAll({ limit: 100 })
            .then(res => setRegiones(lista(res).slice().sort((a, b) => (numeroDeRegion(a) || 0) - (numeroDeRegion(b) || 0))))
            .catch(err => console.error(err));
    }, [setTorneos, setRegiones]);
}

function renderSelectores({ torneos, torneo, cambiarTorneo, etapas, etapa, cambiarEtapa }) {
    return h('div', { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '16px' } },
        h('div', { style: { flex: '1 1 240px', maxWidth: '360px' } },
            h('label', { style: styles.formLabel, htmlFor: 'zonas-torneo' }, 'Torneo'),
            h('select', {
                id: 'zonas-torneo',
                style: { ...styles.formSelect, width: '100%' },
                value: torneo,
                onChange: e => cambiarTorneo(e.target.value)
            },
                h('option', { value: '' }, 'Seleccionar torneo...'),
                torneos.map(t => h('option', { key: t.id_torneo, value: String(t.id_torneo) }, `${t.nombre} (${t.disciplina_nombre || ''})`))
            )
        ),
        h('div', { style: { flex: '1 1 240px', maxWidth: '360px' } },
            h('label', { style: styles.formLabel, htmlFor: 'zonas-etapa' }, 'Etapa'),
            h('select', {
                id: 'zonas-etapa',
                style: { ...styles.formSelect, width: '100%' },
                value: etapa,
                disabled: !torneo,
                onChange: e => cambiarEtapa(e.target.value)
            },
                h('option', { value: '' }, torneo ? 'Seleccionar etapa...' : 'Elegí un torneo'),
                etapas.map(e => h('option', { key: e.id_etapa, value: String(e.id_etapa) }, `${e.nombre} (${e.estado})`))
            )
        )
    );
}

function renderZona({ zona, indice, zonas, regiones, zonaDeRegion, alternar, bloqueada }) {
    return h('div', {
        key: zona.nombre,
        style: { border: '1px solid #e5e7eb', borderRadius: '10px', padding: '14px', backgroundColor: '#ffffff' }
    },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' } },
            h('strong', { style: { fontSize: '15px', color: '#111827' } }, zona.nombre),
            h('span', { style: { fontSize: '12px', color: '#6b7280' } }, `${zona.regiones.length} regiones`)
        ),
        h('div', { role: 'group', 'aria-label': zona.nombre, style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } },
            regiones.map(region => {
                const duena = zonaDeRegion.get(region.id_region);
                const estado = duena === indice ? 'elegida' : (duena !== undefined ? 'ocupada' : 'libre');
                const numero = numeroDeRegion(region);
                return h('button', {
                    key: region.id_region,
                    type: 'button',
                    'aria-pressed': estado === 'elegida',
                    'aria-label': `${region.nombre} en ${zona.nombre}`,
                    title: estado === 'ocupada' ? `${region.nombre} ya está en ${zonas[duena]?.nombre || 'otra zona'}` : region.nombre,
                    disabled: bloqueada || estado === 'ocupada',
                    style: chipStyle(estado),
                    onClick: () => alternar(indice, region.id_region)
                }, numero != null ? String(numero) : region.nombre);
            })
        )
    );
}

function renderResultado(resultado) {
    if (!resultado) return null;
    if (resultado.error) {
        return h('div', { role: 'alert', style: { margin: '0 16px 16px', padding: '10px 12px', borderRadius: '6px', backgroundColor: '#fee2e2', color: '#991b1b', fontSize: '13px' } }, resultado.error);
    }
    return h('div', { role: 'status', style: { margin: '0 16px 16px', padding: '10px 12px', borderRadius: '6px', backgroundColor: '#dcfce7', color: '#166534', fontSize: '13px', lineHeight: 1.6 } },
        h('div', { style: { fontWeight: 600 } }, 'Zonas registradas'),
        (resultado.zonas || []).map(z => h('div', { key: z.nombre }, `${z.nombre}: ${plural(z.equipos, 'equipo', 'equipos')}, ${plural(z.partidos, 'partido vinculado', 'partidos vinculados')}`)),
        resultado.equipos_sin_zona?.length > 0
            ? h('div', { style: { color: '#92400e', marginTop: '6px' } }, `Equipos inscriptos sin zona: ${resultado.equipos_sin_zona.join(', ')}`)
            : null
    );
}

export function TournamentZonesPage() {
    const [torneos, setTorneos] = useState([]);
    const [regiones, setRegiones] = useState([]);
    const [torneo, setTorneo] = useState('');
    const [etapas, setEtapas] = useState([]);
    const [etapa, setEtapa] = useState('');
    const [zonas, setZonas] = useState(zonasVacias());
    const [registradas, setRegistradas] = useState(false);
    const [conFinalizadas, setConFinalizadas] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [precargadas, setPrecargadas] = useState(false);

    useDatosBase(setTorneos, setRegiones);

    const torneoActual = torneos.find(t => String(t.id_torneo) === String(torneo));
    const etapaActual = etapas.find(e => String(e.id_etapa) === String(etapa));
    const preset = presetDeTorneo(torneoActual);
    const etapaCerrada = etapaActual?.estado === 'Finalizada' || conFinalizadas;
    const bloqueada = !etapa || etapaCerrada || guardando;

    const cargarZonas = (idEtapa, torneoElegido) => {
        setZonas(zonasVacias());
        setRegistradas(false);
        setConFinalizadas(false);
        setPrecargadas(false);
        setResultado(null);
        if (!idEtapa) return;
        const presetElegido = presetDeTorneo(torneoElegido);
        Promise.all([
            stageInstanceService.getZonas(idEtapa),
            presetElegido ? regionService.getAll({ limit: 100 }) : null
        ])
            .then(([res, regionesRes]) => {
                const guardadas = res?.zonas || [];
                if (guardadas.length === 0) {
                    if (presetElegido) {
                        setPrecargadas(true);
                        setZonas(zonasDePreset(presetElegido, lista(regionesRes)));
                    }
                    return;
                }
                setRegistradas(true);
                setConFinalizadas(guardadas.some(z => z.estado === 'Finalizada'));
                setZonas(guardadas.map(z => ({ nombre: z.nombre, regiones: (z.regiones || []).map(r => r.id_region) })));
            })
            .catch(err => console.error(err));
    };

    const cambiarEtapa = (valor, torneoElegido = torneoActual) => {
        setEtapa(valor);
        cargarZonas(valor, torneoElegido);
    };

    const cambiarTorneo = (valor) => {
        const elegido = torneos.find(t => String(t.id_torneo) === String(valor));
        setTorneo(valor);
        setEtapas([]);
        cambiarEtapa('', elegido);
        if (!valor) return;
        stageService.getAll({ id_torneo: valor })
            .then(res => {
                const propias = lista(res)
                    .filter(e => String(e.id_torneo) === String(valor) && !esEtapaNacional(e))
                    .sort((a, b) => (a.orden || 0) - (b.orden || 0));
                setEtapas(propias);
                const sugerida = propias.find(e => e.ambito === 'INTERREGIONAL') || propias[0];
                if (sugerida) cambiarEtapa(String(sugerida.id_etapa), elegido);
            })
            .catch(err => console.error(err));
    };

    const zonaDeRegion = new Map();
    zonas.forEach((z, i) => z.regiones.forEach(id => zonaDeRegion.set(id, i)));

    const alternar = (indice, idRegion) => {
        setResultado(null);
        setZonas(prev => prev.map((z, i) => {
            if (i !== indice) return z;
            const tiene = z.regiones.includes(idRegion);
            return { ...z, regiones: tiene ? z.regiones.filter(id => id !== idRegion) : [...z.regiones, idRegion] };
        }));
    };

    const aplicarPreset = () => {
        setResultado(null);
        setZonas(zonasDePreset(preset, regiones));
    };

    const limpiar = () => {
        setResultado(null);
        setZonas(zonasVacias());
    };

    const guardar = async () => {
        const conRegiones = zonas.filter(z => z.regiones.length > 0);
        if (conRegiones.length === 0) {
            setResultado({ error: 'Asigná al menos una región a una zona' });
            return;
        }
        if (registradas && !window.confirm('Esta etapa ya tiene zonas registradas. ¿Reemplazarlas?')) return;
        setGuardando(true);
        try {
            const res = await stageInstanceService.registrarZonas(etapa, conRegiones);
            setResultado(res || {});
            setRegistradas(true);
        } catch (err) {
            setResultado({ error: err.message || 'No se pudieron registrar las zonas' });
        }
        setGuardando(false);
    };

    const asignadas = zonaDeRegion.size;

    return h(Card, null,
        h(CardHeader, { title: 'Zonas del torneo' }),
        h('div', { style: { padding: '0 16px', fontSize: '13px', color: '#6b7280' } },
            'Agrupá las regiones educativas en zonas. Cada zona juega todos contra todos (Round Robin) para pasar a la siguiente etapa.'
        ),
        renderSelectores({ torneos, torneo, cambiarTorneo, etapas, etapa, cambiarEtapa }),
        etapa ? h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '0 16px 16px' } },
            preset ? h('button', { type: 'button', style: botonSecundario, disabled: bloqueada, onClick: aplicarPreset }, `Usar zonas predefinidas de ${preset.etiqueta}`) : null,
            h('button', { type: 'button', style: botonSecundario, disabled: bloqueada, onClick: limpiar }, 'Limpiar'),
            h('span', { style: { fontSize: '13px', color: asignadas === regiones.length ? '#166534' : '#6b7280' } }, `Regiones asignadas: ${asignadas} de ${regiones.length}`),
            precargadas && !registradas ? h('span', { style: { fontSize: '13px', color: '#1e40af' } }, `Zonas de Round Robin de ${preset?.etiqueta || ''} precargadas: revisalas y guardá`) : null,
            etapaCerrada ? h('span', { style: { fontSize: '13px', color: '#92400e' } }, etapaActual?.estado === 'Finalizada' ? 'La etapa está finalizada: las zonas no se pueden modificar' : 'La etapa ya tiene zonas finalizadas: las zonas no se pueden modificar') : null
        ) : null,
        etapa ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px', padding: '0 16px 16px' } },
            zonas.map((zona, indice) => renderZona({ zona, indice, zonas, regiones, zonaDeRegion, alternar, bloqueada }))
        ) : null,
        renderResultado(resultado),
        etapa ? h('div', { style: { display: 'flex', justifyContent: 'flex-end', padding: '0 16px 16px' } },
            h('button', { type: 'button', style: styles.buttonPrimary, disabled: bloqueada, onClick: guardar }, guardando ? 'Guardando...' : 'Guardar zonas')
        ) : null
    );
}

export default TournamentZonesPage;
