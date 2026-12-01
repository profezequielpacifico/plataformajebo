# Desempate de Fútbol, Handball, Vóley y Ringo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Configurar el reglamento de desempate de Fútbol, Handball, Vóley y Ringo.

**Architecture:** Criterios por disciplina sobre el motor existente; los puntos de los sets se suman en `v_posicion_instancia`.

**Tech Stack:** Node/Express, Knex/PostgreSQL, Jest; React sin JSX, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-desempate-futbol-handball-voley-ringo-design.md`

## Global Constraints
- Sin comentarios en el código.
- Criterios exactos de la spec.

## Review Focus
- Un set abierto no suma puntos.
- Disciplinas sin sets: `pts_favor` y `pts_contra` en 0, sin cambio de orden.

---

### Task 1: Datos y motor
**Files:** Create `JEBO-2026-Backend/migrations/20261201140000_desempate_futbol_handball_voley_ringo.js`; Modify `tabla-instancia.js`, `etapa.service.js`, `etapa-instancia.service.js`; Test `tests/integration/desempate-sets.test.js`, `tests/unit/tabla-instancia.test.js`.
- [ ] Integración: la vista suma los puntos de sets cerrados; los criterios quedan cargados por disciplina.
- [ ] Unitarios: Vóley y Ringo ordenan según su reglamento.
- [ ] Commit `feat(clasificacion): reglas de desempate de futbol, handball, voley y ringo`.

### Task 2: Etiquetas por unidad
**Files:** `JEBO-2026-Frontend/src/pages/tournaments/TournamentStagesPage.js`; Test `TournamentStagesPage.test.jsx`.
- [ ] Commit `feat(etapas): criterios de desempate con la unidad de cada disciplina`.
