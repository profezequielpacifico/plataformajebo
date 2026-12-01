const CRITERIOS_MARCADOR = {
  PUNTOS: (f) => Number(f.puntos) || 0,
  DIFERENCIA: (f) => (Number(f.gf) || 0) - (Number(f.gc) || 0),
  A_FAVOR: (f) => Number(f.gf) || 0,
  MENOS_EN_CONTRA: (f) => -(Number(f.gc) || 0),
  OUTS: (f) => Number(f.outs) || 0,
  PUNTOS_A_FAVOR: (f) => Number(f.pts_favor) || 0,
  MENOS_PUNTOS_EN_CONTRA: (f) => -(Number(f.pts_contra) || 0),
  DIFERENCIA_PUNTOS: (f) => (Number(f.pts_favor) || 0) - (Number(f.pts_contra) || 0),
  DIRECTO: null
};

const CRITERIOS_EVALUACION = {
  PUNTAJE: (f) => Number(f.puntaje_promedio) || 0,
  COORDINACION: (f) => Number(f.coord_promedio) || 0,
  MUY_BIEN: (f) => Number(f.muy_bien_total) || 0,
  MENOS_REGULAR: (f) => -(Number(f.regular_total) || 0)
};

const ORDEN_EVALUACION = ['PUNTAJE', 'COORDINACION', 'MUY_BIEN', 'MENOS_REGULAR'];

const criteriosValidos = (criterios) => {
  const lista = Array.isArray(criterios) ? criterios : [];
  const validos = lista.filter((c) => c in CRITERIOS_MARCADOR);
  return validos.length > 0 ? validos : ['PUNTOS', 'DIFERENCIA', 'A_FAVOR'];
};

const funcionesDe = (modalidad, criterios) => (modalidad === 'EVALUACION'
  ? ORDEN_EVALUACION.map((c) => CRITERIOS_EVALUACION[c])
  : criteriosValidos(criterios).filter((c) => CRITERIOS_MARCADOR[c]).map((c) => CRITERIOS_MARCADOR[c]));

const victoriasDirectas = (a, b, enfrentamientos) => {
  let ganadosA = 0;
  let ganadosB = 0;
  for (const p of enfrentamientos) {
    const local = Number(p.id_equipo_local);
    const visitante = Number(p.id_equipo_visitante);
    const gl = Number(p.puntos_local) || 0;
    const gv = Number(p.puntos_visitante) || 0;
    if (gl === gv) continue;
    const ganador = gl > gv ? local : visitante;
    const perdedor = gl > gv ? visitante : local;
    if (ganador === Number(a.id_equipo) && perdedor === Number(b.id_equipo)) ganadosA += 1;
    if (ganador === Number(b.id_equipo) && perdedor === Number(a.id_equipo)) ganadosB += 1;
  }
  return ganadosA - ganadosB;
};

const porId = (a, b) => Number(a.id_equipo) - Number(b.id_equipo);

const partirPor = (grupo, valor) => {
  const ordenado = grupo.slice().sort((a, b) => (valor(b) - valor(a)) || porId(a, b));
  const partes = [];
  for (const fila of ordenado) {
    const ultima = partes[partes.length - 1];
    if (ultima && valor(ultima[0]) === valor(fila)) ultima.push(fila);
    else partes.push([fila]);
  }
  return partes;
};

const bloque = (filas, criterio, empatado = false) => ({ filas, criterio, empatado });

const resolverGrupo = (grupo, criterios, enfrentamientos, desde) => {
  if (grupo.length === 1) return [bloque(grupo, null)];
  for (let k = desde; k < criterios.length; k += 1) {
    const criterio = criterios[k];
    if (criterio === 'DIRECTO') {
      if (grupo.length !== 2) continue;
      const diferencia = victoriasDirectas(grupo[0], grupo[1], enfrentamientos);
      if (diferencia === 0) continue;
      const [primero, segundo] = diferencia > 0 ? grupo : [grupo[1], grupo[0]];
      return [bloque([primero], criterio), bloque([segundo], criterio)];
    }
    const partes = partirPor(grupo, CRITERIOS_MARCADOR[criterio]);
    if (partes.length === 1) continue;
    return partes.flatMap((parte) => resolverGrupo(parte, criterios, enfrentamientos, 0)
      .map((b) => ({ ...b, criterio: b.criterio || (b.empatado ? null : criterio) })));
  }
  return [bloque(grupo.slice().sort(porId), null, true)];
};

const ordenarPorGrupos = (filas, criterios, enfrentamientos) => {
  const [primero] = criterios;
  const grupos = primero === 'DIRECTO' ? [filas] : partirPor(filas, CRITERIOS_MARCADOR[primero]);
  const desde = primero === 'DIRECTO' ? 0 : 1;
  const bloques = grupos.flatMap((grupo) => resolverGrupo(grupo, criterios, enfrentamientos, desde));
  const salida = [];
  for (const b of bloques) {
    const posicion = salida.length + 1;
    for (const fila of b.filas) {
      salida.push({ ...fila, posicion, empatado: b.empatado, criterio_desempate: b.criterio });
    }
  }
  return salida;
};

const comparar = (a, b, funciones) => {
  for (const valor of funciones) {
    const diferencia = valor(b) - valor(a);
    if (diferencia !== 0) return diferencia;
  }
  return 0;
};

const ordenarTabla = (filas, { modalidad = 'LIGA', criterios, enfrentamientos = [] } = {}) => {
  if (modalidad !== 'EVALUACION') {
    return ordenarPorGrupos(filas, criteriosValidos(criterios), enfrentamientos);
  }
  const funciones = funcionesDe(modalidad, criterios);
  const ordenadas = filas
    .slice()
    .sort((a, b) => comparar(a, b, funciones) || Number(a.id_equipo) - Number(b.id_equipo));

  let posicion = 0;
  return ordenadas.map((fila, indice) => {
    const anterior = ordenadas[indice - 1];
    if (!anterior || comparar(anterior, fila, funciones) !== 0) posicion = indice + 1;
    const siguiente = ordenadas[indice + 1];
    const empatado = (anterior && comparar(anterior, fila, funciones) === 0)
      || (siguiente && comparar(fila, siguiente, funciones) === 0);
    return { ...fila, posicion, empatado: Boolean(empatado) };
  });
};

const resolverCorte = (tabla, cantidad) => {
  const clasificados = tabla.slice(0, cantidad);
  const primeroAfuera = tabla[cantidad];
  const ultimoAdentro = clasificados[clasificados.length - 1];
  const empateEnCorte = Boolean(primeroAfuera && ultimoAdentro && primeroAfuera.posicion === ultimoAdentro.posicion);
  return {
    clasificados: empateEnCorte ? [] : clasificados,
    empateEnCorte,
    empatados: empateEnCorte ? tabla.filter((f) => f.posicion === ultimoAdentro.posicion) : []
  };
};

const resolverConDesempate = (tabla, cantidad, elegidos) => {
  const corte = resolverCorte(tabla, cantidad);
  if (!corte.empateEnCorte) return { ...corte, valido: true };

  const posicionEmpate = corte.empatados[0].posicion;
  const seguros = tabla.filter((f) => f.posicion < posicionEmpate);
  const cupos = cantidad - seguros.length;
  const ids = (Array.isArray(elegidos) ? elegidos : []).map(Number);
  const unicos = new Set(ids);
  const validos = corte.empatados.filter((f) => unicos.has(Number(f.id_equipo)));
  if (ids.length !== cupos || unicos.size !== cupos || validos.length !== cupos) {
    return { ...corte, valido: false, cupos };
  }
  return { clasificados: [...seguros, ...validos], empateEnCorte: true, empatados: corte.empatados, valido: true, cupos };
};

const criteriosFinales = (tabla, corte) => {
  const sorteo = new Set(corte.empateEnCorte ? corte.empatados.map((f) => f.id_instancia_participante) : []);
  return Object.fromEntries(tabla.map((f) => [
    f.id_instancia_participante,
    sorteo.has(f.id_instancia_participante) ? 'SORTEO' : (f.criterio_desempate || null)
  ]));
};

const repartirEnZonas = (territorios, porZona) => {
  if (!porZona) return [territorios];
  const zonas = [];
  for (let i = 0; i < territorios.length; i += porZona) {
    zonas.push(territorios.slice(i, i + porZona));
  }
  return zonas;
};

module.exports = { ordenarTabla, resolverCorte, resolverConDesempate, repartirEnZonas, criteriosValidos, criteriosFinales };
