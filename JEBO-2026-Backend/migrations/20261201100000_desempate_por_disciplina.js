const NOMBRE_NORMALIZADO = "translate(lower(nombre), 'áéíóú', 'aeiou')";
const CRITERIOS_BASQUET = ['PUNTOS', 'DIRECTO', 'DIFERENCIA', 'A_FAVOR', 'MENOS_EN_CONTRA'];

exports.up = async (knex) => {
  await knex.schema.alterTable('disciplina', (t) => {
    t.jsonb('criterios_desempate').nullable();
  });
  await knex.raw(
    `UPDATE disciplina SET criterios_desempate = ?::jsonb WHERE ${NOMBRE_NORMALIZADO} LIKE '%basquet%'`,
    [JSON.stringify(CRITERIOS_BASQUET)]
  );
  await knex.schema.alterTable('instancia_participante', (t) => {
    t.string('criterio_desempate', 30).nullable();
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('instancia_participante', (t) => {
    t.dropColumn('criterio_desempate');
  });
  await knex.schema.alterTable('disciplina', (t) => {
    t.dropColumn('criterios_desempate');
  });
};
