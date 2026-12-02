const knex = require('../../src/config/knex');
const etapaInstanciaService = require('../../src/services/etapa-instancia.service');

describe('Región de los equipos para la tabla por etapa - Integración', () => {
  let trx;
  let ids;
  const SUFIJO = Date.now();

  const insertar = async (tabla, fila, id) => (await trx(tabla).insert(fila).returning(id))[0][id];

  beforeAll(async () => {
    trx = await knex.transaction();
    const disciplina = await insertar('disciplina', { nombre: `Regiones ${SUFIJO}` }, 'id_disciplina');
    const regionDistrito = await insertar('region', { nombre: `Región Distrito ${SUFIJO}` }, 'id_region');
    const regionPropia = await insertar('region', { nombre: `Región Propia ${SUFIJO}` }, 'id_region');
    const distrito = await insertar('distrito', { nombre: `D ${SUFIJO}` }, 'id_distrito');
    await insertar('localidad', { nombre: `L ${SUFIJO}`, id_distrito: distrito, id_region: regionDistrito }, 'id_localidad');
    const otroDistrito = await insertar('distrito', { nombre: `D2 ${SUFIJO}` }, 'id_distrito');
    const localidadPropia = await insertar('localidad', { nombre: `LP ${SUFIJO}`, id_distrito: otroDistrito, id_region: regionPropia }, 'id_localidad');
    const institucion = await insertar('institucion', { nombre: `I ${SUFIJO}`, id_distrito: distrito }, 'id_institucion');
    const usuario = await insertar('usuario', {
      nombre: 'U', email: `r${SUFIJO}@test.com`, documento: String(SUFIJO).slice(-8), id_rol: 1, password_hash: 'x'
    }, 'id_usuario');
    const equipo = (nombre, extra = {}) => insertar('equipo', {
      nombre, id_disciplina: disciplina, id_usuario: usuario, id_institucion: institucion, ...extra
    }, 'id_equipo');
    const sinLocalidad = await equipo(`Sin localidad ${SUFIJO}`);
    const conLocalidad = await equipo(`Con localidad ${SUFIJO}`, { id_localidad: localidadPropia });
    ids = { sinLocalidad, conLocalidad, regionDistrito, regionPropia };
  });

  afterAll(async () => {
    await trx.rollback();
    await knex.destroy();
  });

  it('un equipo sin localidad toma la región del distrito de su institución', async () => {
    const regiones = await etapaInstanciaService._regionesDeEquipos([ids.sinLocalidad], trx);
    expect(regiones.get(ids.sinLocalidad)).toEqual({ id_region: ids.regionDistrito, region_nombre: `Región Distrito ${SUFIJO}` });
  });

  it('un equipo con localidad conserva la región de su localidad', async () => {
    const regiones = await etapaInstanciaService._regionesDeEquipos([ids.conLocalidad], trx);
    expect(regiones.get(ids.conLocalidad).id_region).toBe(ids.regionPropia);
  });
});
