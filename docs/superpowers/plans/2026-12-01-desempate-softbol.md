# Desempate de Softbol Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reglamento de Softbol: desempate con outs, carga de outs en vivo y no presentación 11 a 0.

**Architecture:** Datos por disciplina; las vistas `v_marcador_partido` y `v_posicion_instancia` absorben la no presentación y los outs; el motor de desempate suma `OUTS`.

**Tech Stack:** Node/Express, Knex/PostgreSQL, Jest; React sin JSX, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-desempate-softbol-design.md`

## Global Constraints
- Sin comentarios en el código.
- Criterios de Softbol: `["PUNTOS","DIRECTO","MENOS_EN_CONTRA","OUTS","A_FAVOR","DIFERENCIA"]`; no presentación 11.
- Las disciplinas sin `registra_outs` ni `marcador_no_presentacion` no cambian.

## Review Focus
- Un `OUT` nunca suma al marcador ni a las posiciones generales.
- Anular un `OUT` lo descuenta de la tabla.
- La no presentación se rechaza si ya hay anotaciones, si el partido está finalizado o si el equipo no juega el partido.
- La vista nueva de marcador da lo mismo que antes para partidos sin ausente (con y sin sets).

---

### Task 1: Migración y vistas
**Files:** Create `JEBO-2026-Backend/migrations/20261201120000_softbol_outs_y_no_presentacion.js`; Test `tests/integration/softbol-vistas.test.js`
- [ ] Integración: no presentación da 11-0 (y 0-11 si falta el local); los outs aparecen en `v_posicion_instancia` y no en el marcador; un partido normal no cambia.
- [ ] up/down/up en la base de prueba. Commit `feat(softbol): outs y no presentacion en el modelo de datos`.

### Task 2: Motor, eventos y no presentación (backend)
**Files:** `tabla-instancia.js`, `etapa.service.js`, `etapa-instancia.service.js` (`outs` en `_filasTabla`), `evento.service.js`, `evento.repository.js`, `evento.routes.js`, `partido.service.js`, `partido.controller.js`, `partido.routes.js`, `partido.repository.js`; tests unitarios.
- [ ] `OUTS` ordena; `tipo_evento` OUT validado; `marcarNoPresentacion` con sus rechazos.
- [ ] Commit `feat(softbol): desempate con outs y partido por no presentacion`.

### Task 3: Pantallas
**Files:** `MatchLivePage.js`, `matchService.js`, `TournamentStagesPage.js`; tests.
- [ ] Botones de out, historial con outs, tarjeta de no presentación, etiqueta "más outs realizados".
- [ ] Commit `feat(partidos): carga de outs y no presentacion en el partido en vivo`.
