const base = { reglamento: null, descripcion: '', puntos_victoria: 2, puntos_empate: 1, puntos_derrota: 1 };

export const DISCIPLINAS = [
    { ...base, id_disciplina: 2, nombre: 'Basquet jebo 2026', jugadores_por_equipo: 4, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 5, nombre: 'Futbol Jebo 2026', jugadores_por_equipo: 6, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 7, nombre: 'Gimnasia', jugadores_por_equipo: 3, tipo_competencia: 'EVALUACION' },
    { ...base, id_disciplina: 1, nombre: 'Handball Jebo 2026', jugadores_por_equipo: 6, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 8, nombre: 'Mini Atletismo 2026', jugadores_por_equipo: 0, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 6, nombre: 'Ringo Jebo 2026', jugadores_por_equipo: 0, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 4, nombre: 'Voley Jebo 2026', jugadores_por_equipo: 6, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 9, nombre: 'prueba', jugadores_por_equipo: 5, tipo_competencia: 'MARCADOR' },
    { ...base, id_disciplina: 3, nombre: 'softbol jebo 2026', jugadores_por_equipo: 6, tipo_competencia: 'MARCADOR' }
];

export const disciplinasFijas = async () => ({ success: true, data: DISCIPLINAS });
