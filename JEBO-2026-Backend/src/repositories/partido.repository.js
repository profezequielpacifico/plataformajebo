const knex = require('../config/knex');
const { crud } = require('./crud');
const alcanceService = require('../services/alcance.service');

function baseQuery() {
  return knex('partido as p')
    .select(
      'p.*',
      'el.nombre as equipo_local_nombre',
      'ev.nombre as equipo_visitante_nombre',
      'il.nombre as institucion_local_nombre',
      'iv.nombre as institucion_visitante_nombre',
      'ul.nombre as equipo_local_coach',
      'uv.nombre as equipo_visitante_coach',
      'c.nombre as cancha_nombre',
      'c.link_maps',
      'c.ubicacion as cancha_ubicacion',

      'dc.id_cancha as id_cancha',
      't.nombre as torneo',
      't.id_disciplina',
      'd.nombre as disciplina_nombre',
      'd.marcador_por_periodos',
      'd.nombre_periodo',
      'd.max_periodos',
      'd.registra_outs',
      'd.marcador_no_presentacion',
      knex.raw("COALESCE(fc.fecha::text, '') as fecha"),
      knex.raw("COALESCE(hc.hora_inicio::text, '') as hora"),
      knex.raw("(SELECT COALESCE(json_agg(json_build_object('id', u.id_usuario, 'nombre', u.nombre, 'rol', sp.rol)), '[]'::json) FROM staff_partido sp JOIN usuario u ON sp.id_usuario = u.id_usuario WHERE sp.id_partido = p.id_partido) as arbitros"),

      knex.raw('COALESCE(m.puntos_local, 0)::int as puntos_local'),
      knex.raw('COALESCE(m.puntos_visitante, 0)::int as puntos_visitante'),
      knex.raw(
        "CASE WHEN p.estado = 'Finalizado' OR p.resultado_cargado = true " +
        'THEN COALESCE(m.puntos_local, 0)::int::text || \' - \' || COALESCE(m.puntos_visitante, 0)::int::text ' +
        'ELSE NULL END as resultado'
      ),
      'p.reloj_estado',
      'p.reloj_iniciado_en',
      'p.reloj_acumulado_seg'
    )
    .leftJoin('v_marcador_partido as m', 'p.id_partido', 'm.id_partido')
    .join('equipo as el', 'p.id_equipo_local', 'el.id_equipo')
    .join('equipo as ev', 'p.id_equipo_visitante', 'ev.id_equipo')
    .join('torneo as t', 'p.id_torneo', 't.id_torneo')
    .leftJoin('disciplina as d', 't.id_disciplina', 'd.id_disciplina')
    .leftJoin('institucion as il', 'el.id_institucion', 'il.id_institucion')
    .leftJoin('institucion as iv', 'ev.id_institucion', 'iv.id_institucion')
    .leftJoin('usuario as ul', 'el.id_usuario', 'ul.id_usuario')
    .leftJoin('usuario as uv', 'ev.id_usuario', 'uv.id_usuario')
    .leftJoin('disponibilidad_cancha as dc', 'p.id_disponibilidad', 'dc.id_disponibilidad')
    .leftJoin('fecha_horario as fh', 'dc.fecha_horario', 'fh.fecha_horario')
    .leftJoin('cancha as c', 'dc.id_cancha', 'c.id_cancha')
    .leftJoin('fecha_cancha as fc', 'fh.id_fecha_cancha', 'fc.id_fecha_cancha')
    .leftJoin('horarios_cancha as hc', 'fh.id_horario_cancha', 'hc.id_horario_cancha');
}

const aplicarFiltros = (query, { id_torneo, id_equipo, id_equipo_rival, id_region, fecha_desde, fecha_hasta, estado, id_disciplina, id_usuario_arbitro, alcance }) => {

  alcanceService.filtrarPorEquipos(query, alcance, ['p.id_equipo_local', 'p.id_equipo_visitante']);

  if (id_torneo) query.where('p.id_torneo', id_torneo);
  if (id_disciplina) query.where('t.id_disciplina', id_disciplina);
  if (id_region) {
    query.whereExists(function () {
      this.select(1)
        .from('equipo as er')
        .join('localidad as lr', 'er.id_localidad', 'lr.id_localidad')
        .whereRaw('er.id_equipo IN (p.id_equipo_local, p.id_equipo_visitante)')
        .where('lr.id_region', id_region);
    });
  }
  if (id_equipo && id_equipo_rival) {
    query.where(function () {
      this.where({ 'p.id_equipo_local': id_equipo, 'p.id_equipo_visitante': id_equipo_rival })
        .orWhere({ 'p.id_equipo_local': id_equipo_rival, 'p.id_equipo_visitante': id_equipo });
    });
  } else if (id_equipo || id_equipo_rival) {
    const equipo = id_equipo || id_equipo_rival;
    query.where(function () {
      this.where('p.id_equipo_local', equipo)
        .orWhere('p.id_equipo_visitante', equipo);
    });
  }
  if (id_usuario_arbitro) {
    query.whereExists(function () {
      this.select(1)
        .from('staff_partido as sp2')
        .whereRaw('sp2.id_partido = p.id_partido')
        .where('sp2.id_usuario', id_usuario_arbitro);
    });
  }
  if (fecha_desde) query.where('p.creado_en', '>=', fecha_desde);
  if (fecha_hasta) query.where('p.creado_en', '<=', fecha_hasta);
  if (estado) {
    if (Array.isArray(estado)) {
      query.whereIn('p.estado', estado);
    } else {
      query.where('p.estado', estado);
    }
  }
  return query;
};

module.exports = {
  findAll: ({ page = 1, limit = 10, ...filtros } = {}) => {
    const query = aplicarFiltros(baseQuery(), filtros);
    query.orderBy('p.creado_en', 'desc');

    const conteo = knex('partido as p');
    if (filtros.id_disciplina) conteo.join('torneo as t', 'p.id_torneo', 't.id_torneo');
    aplicarFiltros(conteo, filtros);

    return knex.paginate(query, { page, limit }, conteo);
  },
  findById: (id, { alcance } = {}) =>
    alcanceService
      .filtrarPorEquipos(baseQuery(), alcance, ['p.id_equipo_local', 'p.id_equipo_visitante'])
      .where('p.id_partido', id)
      .first(),
  updateStatus: (id, estado) => knex('partido')
    .where('id_partido', id)
    .update({ estado })
    .returning('*').then(r => r[0]),
  fechaDeHoy: () => knex.raw(
    "SELECT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date::text AS hoy"
  ).then(r => r.rows[0].hoy),
  outsPorEquipo: (id, db = knex) => db('evento_partido')
    .where({ id_partido: id, tipo_evento: 'OUT', estado: 'CONFIRMADO' })
    .groupBy('id_equipo')
    .select('id_equipo', db.raw('count(*) AS outs')),
  marcarNoPresentacion: (id, idEquipoAusente, db = knex) => db('partido')
    .where('id_partido', id)
    .whereNot('estado', 'Finalizado')
    .where('resultado_cargado', false)
    .whereNotExists(function sinAnotaciones() {
      this.select(1).from('evento_partido as e')
        .whereRaw('e.id_partido = partido.id_partido')
        .where('e.estado', 'CONFIRMADO')
        .where('e.tipo_evento', 'ANOTACION');
    })
    .update({ id_equipo_ausente: idEquipoAusente, estado: 'Finalizado', actualizado_en: db.fn.now() })
    .returning('id_partido')
    .then((r) => r[0]),
  cerrarResultado: (id, db = knex) => db.raw(`
    UPDATE partido p
    SET goles_local     = COALESCE(m.puntos_local, 0),
        goles_visitante = COALESCE(m.puntos_visitante, 0),
        resultado_cargado = true
    FROM v_marcador_partido m
    WHERE m.id_partido = p.id_partido
      AND p.id_partido = ?
    RETURNING p.*
  `, [id]).then(r => r.rows[0]),
  ...crud('partido', 'id_partido', [
    'resultado_cargado',
    'creado_en',
    'actualizado_en',
    'goles_local',
    'goles_visitante',
    'reloj_estado',
    'reloj_iniciado_en',
    'reloj_acumulado_seg'
  ])
};
