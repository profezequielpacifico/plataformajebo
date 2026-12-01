jest.mock('../../src/config/knex', () => jest.fn());

const etapaInstanciaService = require('../../src/services/etapa-instancia.service');

const BASQUET = ['PUNTOS', 'DIRECTO', 'DIFERENCIA', 'A_FAVOR', 'MENOS_EN_CONTRA'];

describe('EtapaInstanciaService._criterios', () => {
  it('usa los criterios de la disciplina cuando los tiene', () => {
    expect(etapaInstanciaService._criterios({ criterios_desempate: ['PUNTOS'], criterios_disciplina: BASQUET })).toEqual(BASQUET);
  });

  it('cae en los de la etapa cuando la disciplina no tiene', () => {
    expect(etapaInstanciaService._criterios({ criterios_desempate: ['PUNTOS', 'A_FAVOR'], criterios_disciplina: null })).toEqual(['PUNTOS', 'A_FAVOR']);
  });
});

describe('EtapaInstanciaService._tabla', () => {
  afterEach(() => jest.restoreAllMocks());

  it('desempata con el enfrentamiento directo de la instancia', async () => {
    jest.spyOn(etapaInstanciaService, '_filasTabla').mockResolvedValue([
      { id_equipo: 1, equipo_nombre: 'Uno', puntos: 3, gf: 30, gc: 10 },
      { id_equipo: 2, equipo_nombre: 'Dos', puntos: 3, gf: 12, gc: 14 }
    ]);
    const enfrentamientos = jest.spyOn(etapaInstanciaService, '_enfrentamientos').mockResolvedValue([
      { id_equipo_local: 1, id_equipo_visitante: 2, puntos_local: 9, puntos_visitante: 11 }
    ]);

    const tabla = await etapaInstanciaService._tabla(7, { criterios_desempate: null, criterios_disciplina: BASQUET }, 'LIGA');

    expect(enfrentamientos).toHaveBeenCalledWith(7, 'LIGA', expect.anything());
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'DIRECTO'], [1, 'DIRECTO']]);
  });
});

describe('EtapaInstanciaService._criterioVisible', () => {
  const tabla = [
    { id_equipo: 1, criterio_desempate: null, criterio_guardado: 'SORTEO' },
    { id_equipo: 2, criterio_desempate: 'DIRECTO', criterio_guardado: null }
  ];

  it('en una instancia finalizada muestra el criterio que quedó guardado', () => {
    expect(etapaInstanciaService._criterioVisible(tabla, { estado: 'Finalizada' }).map((f) => f.criterio_desempate)).toEqual(['SORTEO', null]);
  });

  it('en una instancia abierta muestra el criterio calculado', () => {
    expect(etapaInstanciaService._criterioVisible(tabla, { estado: 'En Progreso' }).map((f) => f.criterio_desempate)).toEqual([null, 'DIRECTO']);
  });
});
