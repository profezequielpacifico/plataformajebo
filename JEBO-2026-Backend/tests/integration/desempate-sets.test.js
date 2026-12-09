const knex = require('../../src/config/knex');

describe('Puntos de los sets en la tabla de la instancia - Integración', () => {
  let trx;
  let ids;
  const SUFIJO = Date.now();

  const insertar = async (tabla, fila, id) => (await trx(tabla).insert(fila).returning(id))[0][id];

  beforeAll(async () => {
    trx = await knex.transaction();
    const disciplina = await insertar('disciplina', {
      nombre: `Voley Sets ${SUFIJO}`, marcador_por_periodos: true, nombre_periodo: 'Set', max_periodos: 3
    }, 'id_disciplina');
    const distrito = await insertar('distrito', { nombre: `D ${SUFIJO}` }, 'id_distrito');
    const institucion = await insertar('institucion', { nombre: `I ${SUFIJO}`, id_distrito: distrito }, 'id_institucion');
    const usuario = await insertar('usuario', {
      nombre: 'U', email: `v${SUFIJO}@test.com`, documento: String(SUFIJO).slice(-8), id_rol: 1, password_hash: 'x'
    }, 'id_usuario');
    const equipo = (nombre) => insertar('equipo', {
      nombre, id_disciplina: disciplina, id_usuario: usuario, id_institucion: institucion
    }, 'id_equipo');
    const a = await equipo(`A ${SUFIJO}`);
    const b = await equipo(`B ${SUFIJO}`);
    const torneo = await insertar('torneo', { nombre: `T ${SUFIJO}`, id_disciplina: disciplina, fecha_inicio: '2026-12-01' }, 'id_torneo');
    const etapa = await insertar('etapa', { id_torneo: torneo, nombre: 'Zonal', orden: 1 }, 'id_etapa');
    const instancia = await insertar('etapa_instancia', { id_etapa: etapa, nombre: 'Zona 1' }, 'id_etapa_instancia');
    await trx('instancia_participante').insert([
      { id_etapa_instancia: instancia, id_equipo: a },
      { id_etapa_instancia: instancia, id_equipo: b }
    ]);
    const partido = (extra) => insertar('partido', {
      id_torneo: torneo, id_equipo_local: a, id_equipo_visitante: b, id_etapa_instancia: instancia, ...extra
    }, 'id_partido');
    const jugado = await partido({ estado: 'Finalizado' });
    const enJuego = await partido({ estado: 'En Juego' });
    await trx('partido_periodo').insert([
      { id_partido: jugado, numero: 1, estado: 'CERRADO', puntos_local: 25, puntos_visitante: 20, id_equipo_ganador: a },
      { id_partido: jugado, numero: 2, estado: 'CERRADO', puntos_local: 18, puntos_visitante: 25, id_equipo_ganador: b },
      { id_partido: jugado, numero: 3, estado: 'CERRADO', puntos_local: 15, puntos_visitante: 10, id_equipo_ganador: a },
      { id_partido: enJuego, numero: 1, estado: 'CERRADO', puntos_local: 25, puntos_visitante: 0, id_equipo_ganador: a },
      { id_partido: enJuego, numero: 2, estado: 'EN_JUEGO', puntos_local: 7, puntos_visitante: 3 }
    ]);
    ids = { a, b, instancia };
  });

  afterAll(async () => {
    await trx.rollback();
    await knex.destroy();
  });

  it('suma los puntos de los sets cerrados de los partidos finalizados', async () => {
    const filas = await trx('v_posicion_instancia').where('id_etapa_instancia', ids.instancia).orderBy('id_equipo');
    expect(filas.map((f) => [Number(f.gf), Number(f.gc), Number(f.pts_favor), Number(f.pts_contra)]))
      .toEqual([[2, 1, 58, 55], [1, 2, 55, 58]]);
  });
});
