/**
 * Add account_type to users so creators can be 'individual', 'ngo', 'church', etc.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('users', (t) => {
    t.string('account_type').notNullable().defaultTo('individual');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('account_type');
  });
};