const knex = require('../../src/config/knex');
const { PartidoRepository, EventoRepository } = require('../../src/repositories');
const etapaInstanciaService = require('../../src/services/etapa-instancia.service');

describe('Softbol: no presentación y outs en las vistas - Integración', () => {
  let trx;
  let ids;
  const SUFIJO = Date.now();

  const insertar = async (tabla, fila, id) => (await trx(tabla).insert(fila).returning(id))[0][id];

  beforeAll(async () => {
    trx = await knex.transaction();
    const disciplina = await insertar('disciplina', {
      nombre: `Softbol Test ${SUFIJO}`, registra_outs: true, marcador_no_presentacion: 11
    }, 'id_disciplina');
    const distrito = await insertar('distrito', { nombre: `D ${SUFIJO}` }, 'id_distrito');
    const institucion = await insertar('institucion', { nombre: `I ${SUFIJO}`, id_distrito: distrito }, 'id_institucion');
    const usuario = await insertar('usuario', {
      nombre: 'U', email: `s${SUFIJO}@test.com`, documento: String(SUFIJO).slice(-8), id_rol: 1, password_hash: 'x'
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
    const faltaLocal = await partido({ estado: 'Finalizado', id_equipo_ausente: a });
    const faltaVisitante = await partido({ id_equipo_ausente: b });

    await trx('evento_partido').insert([
      { id_partido: jugado, numero_evento: 1, id_equipo: a },
      { id_partido: jugado, numero_evento: 2, id_equipo: b },
      { id_partido: jugado, numero_evento: 3, id_equipo: b },
      { id_partido: jugado, numero_evento: 4, id_equipo: a, tipo_evento: 'OUT' },
      { id_partido: jugado, numero_evento: 5, id_equipo: a, tipo_evento: 'OUT' },
      { id_partido: jugado, numero_evento: 6, id_equipo: b, tipo_evento: 'OUT' },
      { id_partido: jugado, numero_evento: 7, id_equipo: b, tipo_evento: 'OUT', estado: 'ANULADO' }
    ]);
    const pendiente = await partido({});
    const conCarrera = await partido({});
    await trx('evento_partido').insert({ id_partido: conCarrera, numero_evento: 1, id_equipo: a });
    ids = { a, b, instancia, jugado, faltaLocal, faltaVisitante, pendiente, conCarrera };
  });

  afterAll(async () => {
    await trx.rollback();
    await knex.destroy();
  });

  const marcador = (id) => trx('v_marcador_partido').where('id_partido', id).first()
    .then((r) => [Number(r.puntos_local), Number(r.puntos_visitante)]);

  it('un partido jugado cuenta solo las anotaciones, no los outs', async () => {
    expect(await marcador(ids.jugado)).toEqual([1, 2]);
  });

  it('si falta el visitante el local gana por el marcador de no presentación', async () => {
    expect(await marcador(ids.faltaVisitante)).toEqual([11, 0]);
  });

  it('si falta el local gana el visitante', async () => {
    expect(await marcador(ids.faltaLocal)).toEqual([0, 11]);
  });

  it('la tabla de la instancia suma los outs confirmados de partidos finalizados', async () => {
    const filas = await trx('v_posicion_instancia').where('id_etapa_instancia', ids.instancia).orderBy('id_equipo');
    expect(filas.map((f) => [Number(f.outs), Number(f.gf), Number(f.gc)])).toEqual([[2, 1, 13], [1, 13, 1]]);
  });

  it('el repositorio da por no presentación un partido sin anotaciones y lo sella 11 a 0', async () => {
    expect(await PartidoRepository.marcarNoPresentacion(ids.pendiente, ids.a, trx)).toBeTruthy();
    const sellado = await PartidoRepository.cerrarResultado(ids.pendiente, trx);
    expect([sellado.estado, sellado.goles_local, sellado.goles_visitante, sellado.resultado_cargado]).toEqual(['Finalizado', 0, 11, true]);
  });

  it('el repositorio no da por no presentación un partido con anotaciones', async () => {
    expect(await PartidoRepository.marcarNoPresentacion(ids.conCarrera, ids.a, trx)).toBeUndefined();
  });

  it('registra outs en el ledger y los cuenta por equipo', async () => {
    await EventoRepository.registrar(trx, {
      id_partido: ids.conCarrera, id_equipo: ids.b, tipo_evento: 'OUT', id_usuario_arbitro: null, registrado_por: null
    });
    const evento = await trx('evento_partido').where({ id_partido: ids.conCarrera, tipo_evento: 'OUT' }).first();
    expect(evento.numero_evento).toBe(2);
    expect(await PartidoRepository.outsPorEquipo(ids.conCarrera, trx)).toEqual([{ id_equipo: ids.b, outs: '1' }]);
  });

  it('la tabla de la instancia trae los outs para desempatar', async () => {
    const tabla = await etapaInstanciaService._tabla(ids.instancia, { criterios_disciplina: ['PUNTOS', 'OUTS'] }, 'LIGA', trx);
    expect(tabla.find((f) => f.id_equipo === ids.a).outs).toBe(2);
  });
});
