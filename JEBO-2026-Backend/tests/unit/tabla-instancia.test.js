const { ordenarTabla, resolverCorte, resolverConDesempate, repartirEnZonas, criteriosValidos, criteriosFinales } = require('../../src/services/tabla-instancia');

const fila = (id_equipo, puntos, gf = 0, gc = 0) => ({ id_equipo, puntos, gf, gc });

describe('ordenarTabla', () => {
  it('ordena por puntos, diferencia y goles a favor', () => {
    const tabla = ordenarTabla([fila(1, 4, 2, 2), fila(2, 4, 5, 1), fila(3, 6, 1, 0), fila(4, 4, 6, 2)]);
    expect(tabla.map((f) => f.id_equipo)).toEqual([3, 4, 2, 1]);
    expect(tabla.map((f) => f.posicion)).toEqual([1, 2, 3, 4]);
  });

  it('respeta el orden de criterios configurado', () => {
    const tabla = ordenarTabla([fila(1, 6, 1, 0), fila(2, 4, 9, 0)], { criterios: ['A_FAVOR', 'PUNTOS'] });
    expect(tabla[0].id_equipo).toBe(2);
  });

  it('marca el empate cuando los criterios se agotan y comparte la posición', () => {
    const tabla = ordenarTabla([fila(1, 3, 2, 2), fila(2, 3, 2, 2), fila(3, 1, 0, 3)]);
    expect(tabla.map((f) => f.posicion)).toEqual([1, 1, 3]);
    expect(tabla.map((f) => f.empatado)).toEqual([true, true, false]);
  });

  it('en evaluación ordena por puntaje y desempata por coordinación, muy bien y menos regular', () => {
    const tabla = ordenarTabla([
      { id_equipo: 1, puntaje_promedio: 30, coord_promedio: 15, muy_bien_total: 4, regular_total: 2 },
      { id_equipo: 2, puntaje_promedio: 30, coord_promedio: 16, muy_bien_total: 1, regular_total: 9 },
      { id_equipo: 3, puntaje_promedio: 30, coord_promedio: 15, muy_bien_total: 4, regular_total: 1 },
      { id_equipo: 4, puntaje_promedio: 35, coord_promedio: 1, muy_bien_total: 0, regular_total: 0 }
    ], { modalidad: 'EVALUACION' });
    expect(tabla.map((f) => f.id_equipo)).toEqual([4, 2, 3, 1]);
  });
});

describe('ordenarTabla con las reglas de básquet 3x3', () => {
  const BASQUET = ['PUNTOS', 'DIRECTO', 'DIFERENCIA', 'A_FAVOR', 'MENOS_EN_CONTRA'];
  const partido = (local, visitante, gl, gv) => ({
    id_equipo_local: local, id_equipo_visitante: visitante, puntos_local: gl, puntos_visitante: gv
  });
  const ordenar = (filas, enfrentamientos = []) => ordenarTabla(filas, { criterios: BASQUET, enfrentamientos });
  const ids = (tabla) => tabla.map((f) => f.id_equipo);

  it('entre dos empatados decide el enfrentamiento directo aunque la diferencia diga lo contrario', () => {
    const tabla = ordenar([fila(1, 4, 20, 5), fila(2, 4, 10, 9)], [partido(1, 2, 8, 10)]);
    expect(ids(tabla)).toEqual([2, 1]);
    expect(tabla.map((f) => f.posicion)).toEqual([1, 2]);
    expect(tabla.map((f) => f.criterio_desempate)).toEqual(['DIRECTO', 'DIRECTO']);
    expect(tabla.some((f) => f.empatado)).toBe(false);
  });

  it('si el directo quedo igualado o no se jugo, sigue la diferencia de goles', () => {
    expect(ids(ordenar([fila(1, 4, 10, 9), fila(2, 4, 20, 5)], [partido(1, 2, 7, 7)]))).toEqual([2, 1]);
    const sinPartido = ordenar([fila(1, 4, 10, 9), fila(2, 4, 20, 5)]);
    expect(ids(sinPartido)).toEqual([2, 1]);
    expect(sinPartido[0].criterio_desempate).toBe('DIFERENCIA');
  });

  it('entre tres empatados no mira el directo y usa diferencia, a favor y menos en contra', () => {
    const tabla = ordenar(
      [fila(1, 4, 10, 6), fila(2, 4, 12, 8), fila(3, 4, 9, 5)],
      [partido(3, 1, 9, 1), partido(3, 2, 9, 1), partido(1, 2, 9, 1)]
    );
    expect(ids(tabla)).toEqual([2, 1, 3]);
    expect(tabla.map((f) => f.criterio_desempate)).toEqual(['A_FAVOR', 'A_FAVOR', 'A_FAVOR']);
  });

  it('menos goles en contra desempata cuando diferencia y a favor son iguales', () => {
    const tabla = ordenar([fila(1, 4, 10, 6), fila(2, 4, 10, 6), fila(3, 4, 10, 6), fila(4, 2, 0, 0)]);
    expect(tabla.filter((f) => f.empatado).map((f) => f.id_equipo)).toEqual([1, 2, 3]);
    const soloContra = ordenarTabla([fila(1, 4, 10, 6), fila(2, 4, 9, 4)], { criterios: ['PUNTOS', 'MENOS_EN_CONTRA'] });
    expect(ids(soloContra)).toEqual([2, 1]);
    expect(soloContra[0].criterio_desempate).toBe('MENOS_EN_CONTRA');
  });

  it('si un empate de tres se reduce a dos, entre esos dos decide el directo', () => {
    const tabla = ordenar(
      [fila(1, 4, 10, 5), fila(2, 4, 10, 5), fila(3, 4, 4, 8)],
      [partido(1, 2, 3, 6)]
    );
    expect(ids(tabla)).toEqual([2, 1, 3]);
    expect(tabla.map((f) => f.criterio_desempate)).toEqual(['DIRECTO', 'DIRECTO', 'DIFERENCIA']);
  });

  it('si nada separa a los empatados comparten posicion y quedan sin criterio', () => {
    const tabla = ordenar([fila(1, 4, 10, 5), fila(2, 4, 10, 5), fila(3, 6, 0, 0)], [partido(1, 2, 5, 5)]);
    expect(tabla.map((f) => f.posicion)).toEqual([1, 2, 2]);
    expect(tabla.map((f) => f.empatado)).toEqual([false, true, true]);
    expect(tabla.map((f) => f.criterio_desempate)).toEqual([null, null, null]);
  });

  it('los que siguen empatados entre ellos no heredan el criterio que los separó del resto', () => {
    const fila = (id, gf, gc) => ({ id_equipo: id, puntos: 1, gf, gc });
    const tabla = ordenarTabla([fila(1, 0, 2), fila(2, 1, 1), fila(3, 1, 1), fila(4, 0, 1)], { criterios: ['PUNTOS', 'DIFERENCIA', 'A_FAVOR'] });
    expect(tabla.map((f) => [f.id_equipo, f.posicion, f.empatado, f.criterio_desempate])).toEqual([
      [2, 1, true, null], [3, 1, true, null], [4, 3, false, 'DIFERENCIA'], [1, 4, false, 'DIFERENCIA']
    ]);
  });

  it('un equipo que no estaba empatado en puntos no lleva criterio', () => {
    const tabla = ordenar([fila(1, 6, 0, 0), fila(2, 4, 0, 0)]);
    expect(tabla.map((f) => f.criterio_desempate)).toEqual([null, null]);
  });
});

describe('ordenarTabla con los criterios por defecto', () => {
  const comparadorViejo = (filas) => filas.slice().sort((a, b) =>
    (b.puntos - a.puntos) || ((b.gf - b.gc) - (a.gf - a.gc)) || (b.gf - a.gf) || (a.id_equipo - b.id_equipo));

  it('da el mismo orden que el comparador anterior', () => {
    const filas = [];
    for (let i = 1; i <= 40; i += 1) filas.push(fila(i, (i * 7) % 5, (i * 3) % 4, (i * 5) % 3));
    expect(ordenarTabla(filas).map((f) => f.id_equipo)).toEqual(comparadorViejo(filas).map((f) => f.id_equipo));
  });
});

describe('resolverCorte', () => {
  it('devuelve los clasificados cuando el corte es claro', () => {
    const tabla = ordenarTabla([fila(1, 6), fila(2, 3), fila(3, 0)]);
    const corte = resolverCorte(tabla, 1);
    expect(corte.empateEnCorte).toBe(false);
    expect(corte.clasificados.map((f) => f.id_equipo)).toEqual([1]);
  });

  it('no elige a nadie si el empate cae justo en el corte', () => {
    const tabla = ordenarTabla([fila(1, 3, 1, 1), fila(2, 3, 1, 1), fila(3, 0)]);
    const corte = resolverCorte(tabla, 1);
    expect(corte.empateEnCorte).toBe(true);
    expect(corte.clasificados).toEqual([]);
    expect(corte.empatados.map((f) => f.id_equipo)).toEqual([1, 2]);
  });

  it('ignora un empate que queda por debajo del corte', () => {
    const tabla = ordenarTabla([fila(1, 6), fila(2, 0, 1, 1), fila(3, 0, 1, 1)]);
    expect(resolverCorte(tabla, 1).empateEnCorte).toBe(false);
  });

  it('acepta pedir más clasificados que equipos', () => {
    const tabla = ordenarTabla([fila(1, 6), fila(2, 0)]);
    expect(resolverCorte(tabla, 5).clasificados).toHaveLength(2);
  });
});

describe('resolverConDesempate', () => {
  const empatada = () => ordenarTabla([fila(1, 6), fila(2, 3, 1, 1), fila(3, 3, 1, 1), fila(4, 0)]);

  it('sin empate no necesita elección', () => {
    const corte = resolverConDesempate(empatada(), 1);
    expect(corte.valido).toBe(true);
    expect(corte.clasificados.map((f) => f.id_equipo)).toEqual([1]);
  });

  it('rechaza finalizar un empate sin elegir', () => {
    const corte = resolverConDesempate(empatada(), 2);
    expect(corte.valido).toBe(false);
    expect(corte.cupos).toBe(1);
  });

  it('suma al elegido a los que ya clasificaban', () => {
    const corte = resolverConDesempate(empatada(), 2, [3]);
    expect(corte.valido).toBe(true);
    expect(corte.clasificados.map((f) => f.id_equipo)).toEqual([1, 3]);
  });

  it('rechaza a un equipo que no está empatado', () => {
    expect(resolverConDesempate(empatada(), 2, [4]).valido).toBe(false);
  });

  it('rechaza elegir más equipos que cupos o repetir', () => {
    expect(resolverConDesempate(empatada(), 2, [2, 3]).valido).toBe(false);
    const dobles = ordenarTabla([fila(1, 3, 1, 1), fila(2, 3, 1, 1), fila(3, 3, 1, 1)]);
    expect(resolverConDesempate(dobles, 2, [1, 1]).valido).toBe(false);
  });
});

describe('repartirEnZonas', () => {
  it('agrupa de a N y deja el resto en la última zona', () => {
    expect(repartirEnZonas([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('sin tamaño deja una sola zona', () => {
    expect(repartirEnZonas([1, 2, 3], null)).toEqual([[1, 2, 3]]);
  });
});

describe('criteriosValidos', () => {
  it('descarta lo desconocido y cae en el orden por defecto', () => {
    expect(criteriosValidos(['DIFERENCIA', 'OTRO'])).toEqual(['DIFERENCIA']);
    expect(criteriosValidos(null)).toEqual(['PUNTOS', 'DIFERENCIA', 'A_FAVOR']);
  });
});

describe('criteriosFinales', () => {
  const tabla = [
    { id_instancia_participante: 11, id_equipo: 1, posicion: 1, criterio_desempate: 'DIRECTO' },
    { id_instancia_participante: 12, id_equipo: 2, posicion: 2, criterio_desempate: 'DIRECTO' },
    { id_instancia_participante: 13, id_equipo: 3, posicion: 3, criterio_desempate: null },
    { id_instancia_participante: 14, id_equipo: 4, posicion: 3, criterio_desempate: null }
  ];

  it('conserva el criterio del motor cuando no hubo sorteo', () => {
    const corte = resolverConDesempate(tabla, 2, []);
    expect(criteriosFinales(tabla, corte)).toEqual({ 11: 'DIRECTO', 12: 'DIRECTO', 13: null, 14: null });
  });

  it('marca SORTEO a los empatados que definió el admin en el corte', () => {
    const corte = resolverConDesempate(tabla, 3, [4]);
    expect(criteriosFinales(tabla, corte)).toEqual({ 11: 'DIRECTO', 12: 'DIRECTO', 13: 'SORTEO', 14: 'SORTEO' });
  });
});

describe('ordenarTabla con las reglas de softbol', () => {
  const SOFTBOL = ['PUNTOS', 'DIRECTO', 'MENOS_EN_CONTRA', 'OUTS', 'A_FAVOR', 'DIFERENCIA'];
  const equipo = (id, gf, gc, outs) => ({ id_equipo: id, puntos: 4, gf, gc, outs });

  it('entre tres empatados decide primero quien recibió menos carreras', () => {
    const tabla = ordenarTabla([equipo(1, 20, 9, 30), equipo(2, 5, 4, 10), equipo(3, 12, 6, 20)], { criterios: SOFTBOL });
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'MENOS_EN_CONTRA'], [3, 'MENOS_EN_CONTRA'], [1, 'MENOS_EN_CONTRA']]);
  });

  it('con las mismas carreras en contra deciden los outs antes que las carreras a favor', () => {
    const tabla = ordenarTabla([equipo(1, 20, 5, 10), equipo(2, 8, 5, 18), equipo(3, 9, 5, 12)], { criterios: SOFTBOL });
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'OUTS'], [3, 'OUTS'], [1, 'OUTS']]);
  });
});

describe('ordenarTabla con las reglas de vóley y ringo', () => {
  const VOLEY = ['PUNTOS', 'A_FAVOR', 'MENOS_EN_CONTRA', 'MENOS_PUNTOS_EN_CONTRA', 'PUNTOS_A_FAVOR'];
  const RINGO = ['PUNTOS', 'DIFERENCIA', 'DIFERENCIA_PUNTOS', 'PUNTOS_A_FAVOR'];
  const equipo = (id, gf, gc, pts_favor, pts_contra) => ({ id_equipo: id, puntos: 4, gf, gc, pts_favor, pts_contra });

  it('en vóley con los mismos sets decide quien recibió menos puntos', () => {
    const tabla = ordenarTabla([equipo(1, 4, 3, 160, 150), equipo(2, 4, 3, 140, 130)], { criterios: VOLEY });
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'MENOS_PUNTOS_EN_CONTRA'], [1, 'MENOS_PUNTOS_EN_CONTRA']]);
  });

  it('en vóley con los mismos puntos en contra deciden los puntos a favor', () => {
    const tabla = ordenarTabla([equipo(1, 4, 3, 140, 130), equipo(2, 4, 3, 150, 130)], { criterios: VOLEY });
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'PUNTOS_A_FAVOR'], [1, 'PUNTOS_A_FAVOR']]);
  });

  it('en ringo con la misma diferencia de períodos decide la diferencia de puntos', () => {
    const tabla = ordenarTabla([equipo(1, 5, 3, 90, 80), equipo(2, 4, 2, 70, 50)], { criterios: RINGO });
    expect(tabla.map((f) => [f.id_equipo, f.criterio_desempate])).toEqual([[2, 'DIFERENCIA_PUNTOS'], [1, 'DIFERENCIA_PUNTOS']]);
  });
});
