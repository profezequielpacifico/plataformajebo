# Desempate de Softbol, outs y no presentación

## Por qué
El reglamento de Softbol define su propio desempate, que usa outs realizados, y un resultado fijo de 11 a 0 para el partido ganado por no presentación. Hoy el sistema no registra outs ni no presentaciones.

## Regla (aprobada por el usuario)
- Empate en puntos entre 2 equipos: decide el partido entre ellos.
- Entre 3 o más: menos carreras en contra, más outs realizados, más carreras a favor, mayor diferencia (el texto dice "menor"; el usuario confirmó que es la diferencia habitual), sorteo que define el admin.
- No presentación: el equipo presente gana 11 a 0 (3 + 3 + 5 carreras).

## Enfoques
- Outs: **A. evento `OUT` en el partido en vivo (elegido)**, igual que las carreras y anulable. B. Casilleros de outs al cerrar el resultado: más simple, sin detalle ni corrección.
- No presentación: **valor por disciplina (`marcador_no_presentacion`) aplicado en `v_marcador_partido` (elegido)**, así el marcador, las posiciones y la tabla de la instancia lo ven sin cambios. Cargar 11 eventos falsos ensucia el historial.

## Diseño
- Migración: `disciplina.registra_outs boolean default false`, `disciplina.marcador_no_presentacion int null`, `partido.id_equipo_ausente int null` (FK equipo). Softbol: `registra_outs`, 11, criterios `PUNTOS, DIRECTO, MENOS_EN_CONTRA, OUTS, A_FAVOR, DIFERENCIA`. `v_marcador_partido` usa el valor de la disciplina cuando hay ausente. `v_posicion_instancia` agrega `outs` (eventos `OUT` confirmados del equipo en partidos finalizados).
- Motor: criterio `OUTS` (mayor gana). `etapa.service` lo acepta.
- Eventos: `POST /matches/:id/events` acepta `tipo_evento` `ANOTACION` (por defecto) u `OUT`; `OUT` solo si la disciplina registra outs. El out se carga al equipo que lo realizó.
- No presentación: `PATCH /matches/:id/no-presentacion { id_equipo_ausente }`, admin o árbitro asignado; solo si el partido no está finalizado, no tiene el resultado cerrado ni anotaciones confirmadas y la disciplina tiene marcador de no presentación. Deja el partido Finalizado con el resultado sellado, recalcula posiciones y registra bitácora.
- Front: en el partido en vivo, botones "Out de X" y conteo de outs si la disciplina registra outs; el historial marca los outs; tarjeta "No se presentó" con confirmación. La tabla de la instancia etiqueta `OUTS` como "más outs realizados".

## Fuera de alcance
- No presentación para otras disciplinas (alcanza con cargarles el valor).
- Outs en el fixture público.
