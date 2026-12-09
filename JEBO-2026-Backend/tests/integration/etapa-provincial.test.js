const knex = require('../../src/config/knex');
const migracion = require('../../migrations/20261209120000_etapa_interregional_a_provincial');

describe('Renombre de la etapa interregional a provincial - Integración', () => {
  let trx;
  let ids;
  const SUFIJO = Date.now();

  const insertar = async (tabla, fila, id) => (await trx(tabla).insert(fila).returning(id))[0][id];
  const nombreEtapa = async (id) => (await trx('etapa').where('id_etapa', id).first()).nombre;
  const nombreInstancia = async (id) => (await trx('etapa_instancia').where('id_etapa_instancia', id).first()).nombre;

  beforeAll(async () => {
    trx = await knex.transaction();
    const disciplina = await insertar('disciplina', { nombre: `Provincial ${SUFIJO}` }, 'id_disciplina');
    const torneo = await insertar('torneo', { nombre: `T ${SUFIJO}`, id_disciplina: disciplina, fecha_inicio: '2026-12-09' }, 'id_torneo');
    const interregional = await insertar('etapa', { id_torneo: torneo, nombre: 'Interregional', orden: 3, ambito: 'INTERREGIONAL' }, 'id_etapa');
    const regional = await insertar('etapa', { id_torneo: torneo, nombre: 'Regional', orden: 2, ambito: 'REGION' }, 'id_etapa');
    const zonaUnica = await insertar('etapa_instancia', { id_etapa: interregional, nombre: 'Interregional' }, 'id_etapa_instancia');
    const zonaA = await insertar('etapa_instancia', { id_etapa: interregional, nombre: 'Zona A' }, 'id_etapa_instancia');
    ids = { interregional, regional, zonaUnica, zonaA };
    await migracion.up(trx);
  });

  afterAll(async () => {
    await trx.rollback();
    await knex.destroy();
  });

  it('la etapa interregional pasa a llamarse Provincial', async () => {
    expect(await nombreEtapa(ids.interregional)).toBe('Provincial');
  });

  it('la zona que llevaba el nombre de la etapa también pasa a Provincial', async () => {
    expect(await nombreInstancia(ids.zonaUnica)).toBe('Provincial');
  });

  it('no toca las otras etapas ni las zonas con nombre propio', async () => {
    expect(await nombreEtapa(ids.regional)).toBe('Regional');
    expect(await nombreInstancia(ids.zonaA)).toBe('Zona A');
  });

  it('al revertir vuelve a Interregional', async () => {
    await migracion.down(trx);
    expect(await nombreEtapa(ids.interregional)).toBe('Interregional');
    expect(await nombreInstancia(ids.zonaUnica)).toBe('Interregional');
    expect(await nombreInstancia(ids.zonaA)).toBe('Zona A');
  });
});
