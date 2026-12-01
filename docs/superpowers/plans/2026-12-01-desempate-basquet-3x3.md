# Desempate de Básquet 3x3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Aplicar el reglamento de desempate de Básquet 3x3 y registrar qué criterio resolvió cada empate.

**Architecture:** Criterios por disciplina que pisan los de la etapa; el motor de `tabla-instancia` resuelve por grupos y agrega enfrentamiento directo y menos goles en contra; `finalizar` persiste el criterio y marca `SORTEO` lo que define el admin.

**Tech Stack:** Node/Express, Knex/PostgreSQL, Jest; React sin JSX, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-desempate-basquet-3x3-design.md`

## Global Constraints
- Sin comentarios en el código.
- Las disciplinas que no son Básquet 3x3 conservan exactamente el orden actual.
- Criterios de Básquet 3x3: `["PUNTOS","DIRECTO","DIFERENCIA","A_FAVOR","MENOS_EN_CONTRA"]`.
- Etiquetas: DIRECTO "enfrentamiento directo", DIFERENCIA "diferencia de goles", A_FAVOR "goles a favor", MENOS_EN_CONTRA "menos goles en contra", SORTEO "sorteo".

## Review Focus
- Empate de 3 que se reduce a 2: decide el directo entre esos 2.
- Directo igualado o sin partido entre ellos: siguen diferencia, a favor, en contra.
- Criterios por defecto: el orden coincide con el comparador viejo, incluido el desempate final por `id_equipo`.
- Mejores adicionales (equipos de grupos distintos): el directo no decide nada y no rompe.
- Empate total en el corte: el admin elige y queda `SORTEO`; debajo del corte siguen empatados.

---

### Task 1: Motor de desempate por grupos
**Files:** Modify `JEBO-2026-Backend/src/services/tabla-instancia.js`; Test `JEBO-2026-Backend/tests/unit/tabla-instancia.test.js`
**Produces:** `ordenarTabla(filas, { modalidad, criterios, enfrentamientos })` → filas con `posicion`, `empatado`, `criterio_desempate`.
- [ ] Tests: 2 empatados, el directo decide aunque la diferencia diga lo contrario; directo igualado → diferencia; 3 empatados ignoran el directo y usan diferencia, a favor, menos en contra; 3 que se reducen a 2 → directo; sin criterio que separe → `empatado` y misma posición; criterios por defecto dan el mismo orden que antes.
- [ ] Implementar y correr `tests/unit/tabla-instancia.test.js`.
- [ ] Commit `feat(clasificacion): desempate por grupos con enfrentamiento directo`.

### Task 2: Datos, servicio y persistencia
**Files:** Create `JEBO-2026-Backend/migrations/20261201100000_desempate_por_disciplina.js`; Modify `etapa-instancia.service.js`, `etapa.service.js` (claves válidas); Test el que cubra `finalizar`.
- [ ] Migración: `disciplina.criterios_desempate jsonb null` (Básquet cargado), `instancia_participante.criterio_desempate varchar(30) null`; up/down probados en `jebo_sets_scratch`.
- [ ] `_etapaConTorneo` trae `d.criterios_desempate`; `_tabla` usa los de la disciplina si existen y pasa los enfrentamientos.
- [ ] `finalizar` guarda `criterio_desempate` y `SORTEO` para los elegidos; bitácora con `desempate_por_sorteo`.
- [ ] Commit `feat(clasificacion): reglas de desempate de basquet 3x3`.

### Task 3: Pantalla de la instancia
**Files:** Modify `JEBO-2026-Frontend/src/pages/tournaments/TournamentStagesPage.js`; Test `tests/pages/tournaments/TournamentStagesPage.test.jsx`
- [ ] Tests: muestra "por enfrentamiento directo" bajo el estado; el aviso de empate dice "Sorteo: elegí el ganador".
- [ ] Commit `feat(etapas): muestra el criterio de desempate y el sorteo`.
