const NOMBRE_NORMALIZADO = "translate(lower(nombre), 'áéíóú', 'aeiou')";

const CRITERIOS = [
  { patron: '(futbol|football)', criterios: ['PUNTOS', 'DIFERENCIA', 'A_FAVOR', 'MENOS_EN_CONTRA'] },
  { patron: 'handball', criterios: ['PUNTOS', 'DIFERENCIA', 'A_FAVOR', 'MENOS_EN_CONTRA'] },
  { patron: '(voley|voleibol)', criterios: ['PUNTOS', 'A_FAVOR', 'MENOS_EN_CONTRA', 'MENOS_PUNTOS_EN_CONTRA', 'PUNTOS_A_FAVOR'] },
  { patron: 'ringo', criterios: ['PUNTOS', 'DIFERENCIA', 'DIFERENCIA_PUNTOS', 'PUNTOS_A_FAVOR'] }
];

const vistaPosiciones = (conPuntosDeSets) => `
    CREATE OR REPLACE VIEW v_posicion_instancia AS
    SELECT
      ip.id_etapa_instancia,
      ip.id_equipo,
      COUNT(r.id_partido) AS pj,
      COUNT(r.id_partido) FILTER (WHERE r.gf > r.gc) AS pg,
      COUNT(r.id_partido) FILTER (WHERE r.gf = r.gc) AS pe,
      COUNT(r.id_partido) FILTER (WHERE r.gf < r.gc) AS pp,
      COALESCE(SUM(r.gf), 0) AS gf,
      COALESCE(SUM(r.gc), 0) AS gc,
      COUNT(r.id_partido) FILTER (WHERE r.gf > r.gc) * d.puntos_victoria
        + COUNT(r.id_partido) FILTER (WHERE r.gf = r.gc) * d.puntos_empate
        + COUNT(r.id_partido) FILTER (WHERE r.gf < r.gc) * d.puntos_derrota AS puntos,
      COALESCE(SUM(r.outs), 0) AS outs${conPuntosDeSets ? `,
      COALESCE(SUM(r.pts_favor), 0) AS pts_favor,
      COALESCE(SUM(r.pts_contra), 0) AS pts_contra` : ''}
    FROM instancia_participante ip
    JOIN etapa_instancia ei ON ei.id_etapa_instancia = ip.id_etapa_instancia
    JOIN etapa et ON et.id_etapa = ei.id_etapa
    JOIN torneo t ON t.id_torneo = et.id_torneo
    JOIN disciplina d ON d.id_disciplina = t.id_disciplina
    LEFT JOIN LATERAL (
      SELECT
        p.id_partido,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN m.puntos_local ELSE m.puntos_visitante END AS gf,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN m.puntos_visitante ELSE m.puntos_local END AS gc,
        (SELECT count(*) FROM evento_partido e
          WHERE e.id_partido = p.id_partido AND e.id_equipo = ip.id_equipo
            AND e.estado = 'CONFIRMADO' AND e.tipo_evento = 'OUT') AS outs${conPuntosDeSets ? `,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN s.puntos_local ELSE s.puntos_visitante END AS pts_favor,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN s.puntos_visitante ELSE s.puntos_local END AS pts_contra` : ''}
      FROM partido p
      JOIN v_marcador_partido m ON m.id_partido = p.id_partido${conPuntosDeSets ? `
      LEFT JOIN v_puntos_periodo_partido s ON s.id_partido = p.id_partido` : ''}
      WHERE p.id_etapa_instancia = ip.id_etapa_instancia
        AND p.estado = 'Finalizado'
        AND ip.id_equipo IN (p.id_equipo_local, p.id_equipo_visitante)
    ) r ON true
    GROUP BY ip.id_etapa_instancia, ip.id_equipo, d.puntos_victoria, d.puntos_empate, d.puntos_derrota`;

exports.up = async (knex) => {
  await knex.raw(vistaPosiciones(true));
  for (const { patron, criterios } of CRITERIOS) {
    await knex.raw(
      `UPDATE disciplina SET criterios_desempate = ?::jsonb WHERE ${NOMBRE_NORMALIZADO} ~ ?`,
      [JSON.stringify(criterios), patron]
    );
  }
};

exports.down = async (knex) => {
  for (const { patron } of CRITERIOS) {
    await knex.raw(`UPDATE disciplina SET criterios_desempate = NULL WHERE ${NOMBRE_NORMALIZADO} ~ ?`, [patron]);
  }
  await knex.raw('DROP VIEW v_posicion_instancia');
  await knex.raw(vistaPosiciones(false));
};
