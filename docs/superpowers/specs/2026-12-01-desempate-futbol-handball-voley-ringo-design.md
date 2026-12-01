# Desempate de Fútbol, Handball, Vóley y Ringo

## Por qué
El 19/11 el usuario pasó el reglamento de desempate de estas cuatro disciplinas y nunca se configuró: hoy usan el orden general (puntos, diferencia, a favor).

## Regla (del reglamento)
- Fútbol y Handball: diferencia de goles, más goles a favor, menos goles en contra, sorteo.
- Vóley: más sets a favor, menos sets en contra, menos puntos en contra, más puntos a favor, sorteo.
- Ringo: diferencia de períodos, diferencia de puntos, más puntos a favor, sorteo.
- El sorteo es el que ya define el admin en el corte.

## Enfoque
Mismo mecanismo que Básquet y Softbol: `disciplina.criterios_desempate`. En Vóley y Ringo el marcador del partido son sets o períodos ganados, así que `A_FAVOR`, `MENOS_EN_CONTRA` y `DIFERENCIA` ya hablan de sets o períodos. Los puntos dentro de cada set salen de `v_puntos_periodo_partido` (solo sets cerrados) y se suman en `v_posicion_instancia` como `pts_favor` y `pts_contra`. Criterios nuevos: `PUNTOS_A_FAVOR`, `MENOS_PUNTOS_EN_CONTRA`, `DIFERENCIA_PUNTOS`.

## Diseño
- Migración: columnas `pts_favor`, `pts_contra` en `v_posicion_instancia`; criterios por disciplina (nombres normalizados `futbol|football`, `handball`, `voley|voleibol`, `ringo`):
  - Fútbol, Handball: `PUNTOS, DIFERENCIA, A_FAVOR, MENOS_EN_CONTRA`
  - Vóley: `PUNTOS, A_FAVOR, MENOS_EN_CONTRA, MENOS_PUNTOS_EN_CONTRA, PUNTOS_A_FAVOR`
  - Ringo: `PUNTOS, DIFERENCIA, DIFERENCIA_PUNTOS, PUNTOS_A_FAVOR`
- Los partidos jugados antes de los sets no tienen puntos por set: cuentan 0 (acordado el 19/11).
- Pantalla: la etiqueta del criterio usa la unidad de la disciplina (goles, sets, períodos, carreras, puntos): "por más sets a favor", "por diferencia de períodos", "por más puntos a favor".

## Fuera de alcance
- Enfrentamiento directo en estas disciplinas: su reglamento no lo pide.
