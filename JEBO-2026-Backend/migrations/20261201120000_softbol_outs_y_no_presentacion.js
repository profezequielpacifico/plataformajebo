const NOMBRE_NORMALIZADO = "translate(lower(nombre), 'áéíóú', 'aeiou')";
const CRITERIOS_SOFTBOL = ['PUNTOS', 'DIRECTO', 'MENOS_EN_CONTRA', 'OUTS', 'A_FAVOR', 'DIFERENCIA'];

const marcadorDe = (columnaEquipo) => `
         CASE WHEN EXISTS (SELECT 1 FROM partido_periodo pp WHERE pp.id_partido = p.id_partido)
           THEN (SELECT count(*) FROM partido_periodo pp
                  WHERE pp.id_partido = p.id_partido AND pp.estado = 'CERRADO'
                    AND pp.id_equipo_ganador = p.${columnaEquipo})
           ELSE (SELECT count(*) FROM evento_partido e
                  WHERE e.id_partido = p.id_partido AND e.id_equipo = p.${columnaEquipo}
                    AND e.estado = 'CONFIRMADO' AND e.tipo_evento = 'ANOTACION')
         END`;

const VISTA_MARCADOR_ANTERIOR = `
  CREATE OR REPLACE VIEW v_marcador_partido AS
  SELECT p.id_partido,
         p.id_equipo_local,
         p.id_equipo_visitante,
         ${marcadorDe('id_equipo_local')} AS puntos_local,
         ${marcadorDe('id_equipo_visitante')} AS puntos_visitante
    FROM partido p`;

const conAusente = (columnaEquipo) => `
         CASE WHEN p.id_equipo_ausente IS NULL THEN ${marcadorDe(columnaEquipo)}
              WHEN p.id_equipo_ausente = p.${columnaEquipo} THEN 0
              ELSE COALESCE(d.marcador_no_presentacion, 0)
         END`;

const VISTA_MARCADOR = `
  CREATE OR REPLACE VIEW v_marcador_partido AS
  SELECT p.id_partido,
         p.id_equipo_local,
         p.id_equipo_visitante,
         ${conAusente('id_equipo_local')} AS puntos_local,
         ${conAusente('id_equipo_visitante')} AS puntos_visitante
    FROM partido p
    LEFT JOIN torneo t ON t.id_torneo = p.id_torneo
    LEFT JOIN disciplina d ON d.id_disciplina = t.id_disciplina`;

const vistaPosiciones = (conOuts) => `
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
        + COUNT(r.id_partido) FILTER (WHERE r.gf < r.gc) * d.puntos_derrota AS puntos${conOuts ? `,
      COALESCE(SUM(r.outs), 0) AS outs` : ''}
    FROM instancia_participante ip
    JOIN etapa_instancia ei ON ei.id_etapa_instancia = ip.id_etapa_instancia
    JOIN etapa et ON et.id_etapa = ei.id_etapa
    JOIN torneo t ON t.id_torneo = et.id_torneo
    JOIN disciplina d ON d.id_disciplina = t.id_disciplina
    LEFT JOIN LATERAL (
      SELECT
        p.id_partido,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN m.puntos_local ELSE m.puntos_visitante END AS gf,
        CASE WHEN p.id_equipo_local = ip.id_equipo THEN m.puntos_visitante ELSE m.puntos_local END AS gc${conOuts ? `,
        (SELECT count(*) FROM evento_partido e
          WHERE e.id_partido = p.id_partido AND e.id_equipo = ip.id_equipo
            AND e.estado = 'CONFIRMADO' AND e.tipo_evento = 'OUT') AS outs` : ''}
      FROM partido p
      JOIN v_marcador_partido m ON m.id_partido = p.id_partido
      WHERE p.id_etapa_instancia = ip.id_etapa_instancia
        AND p.estado = 'Finalizado'
        AND ip.id_equipo IN (p.id_equipo_local, p.id_equipo_visitante)
    ) r ON true
    GROUP BY ip.id_etapa_instancia, ip.id_equipo, d.puntos_victoria, d.puntos_empate, d.puntos_derrota`;

exports.up = async (knex) => {
  await knex.schema.alterTable('disciplina', (t) => {
    t.boolean('registra_outs').notNullable().defaultTo(false);
    t.integer('marcador_no_presentacion').nullable();
  });
  await knex.raw('ALTER TABLE disciplina ADD CONSTRAINT disciplina_marcador_no_presentacion_ck CHECK (marcador_no_presentacion IS NULL OR marcador_no_presentacion > 0)');
  await knex.raw(
    `UPDATE disciplina
        SET registra_outs = true, marcador_no_presentacion = 11, criterios_desempate = ?::jsonb
      WHERE ${NOMBRE_NORMALIZADO} LIKE '%softbol%'`,
    [JSON.stringify(CRITERIOS_SOFTBOL)]
  );
  await knex.schema.alterTable('partido', (t) => {
    t.integer('id_equipo_ausente').nullable().references('id_equipo').inTable('equipo');
  });
  await knex.raw(`ALTER TABLE partido ADD CONSTRAINT partido_equipo_ausente_ck
    CHECK (id_equipo_ausente IS NULL OR id_equipo_ausente IN (id_equipo_local, id_equipo_visitante))`);
  await knex.raw("ALTER TABLE evento_partido ADD CONSTRAINT evento_partido_tipo_ck CHECK (tipo_evento IN ('ANOTACION', 'OUT'))");
  await knex.raw(VISTA_MARCADOR);
  await knex.raw(vistaPosiciones(true));
};

exports.down = async (knex) => {
  await knex.raw('DROP VIEW v_posicion_instancia');
  await knex.raw(vistaPosiciones(false));
  await knex.raw(VISTA_MARCADOR_ANTERIOR);
  await knex.raw('ALTER TABLE evento_partido DROP CONSTRAINT evento_partido_tipo_ck');
  await knex.schema.alterTable('partido', (t) => {
    t.dropColumn('id_equipo_ausente');
  });
  await knex.raw(`UPDATE disciplina SET criterios_desempate = NULL WHERE ${NOMBRE_NORMALIZADO} LIKE '%softbol%'`);
  await knex.schema.alterTable('disciplina', (t) => {
    t.dropColumn('marcador_no_presentacion');
    t.dropColumn('registra_outs');
  });
};
