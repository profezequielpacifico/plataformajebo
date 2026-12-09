const renombrar = async (knex, de, a) => {
  await knex('etapa').whereRaw('lower(trim(nombre)) = ?', [de.toLowerCase()]).update({ nombre: a });
  await knex('etapa_instancia').whereRaw('lower(trim(nombre)) = ?', [de.toLowerCase()]).update({ nombre: a });
};

exports.up = (knex) => renombrar(knex, 'Interregional', 'Provincial');

exports.down = (knex) => renombrar(knex, 'Provincial', 'Interregional');
