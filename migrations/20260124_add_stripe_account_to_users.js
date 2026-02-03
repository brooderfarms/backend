/**
 * Add stripe_account_id to users to store Connect account ids
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('users', (t) => {
    t.string('stripe_account_id').nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('stripe_account_id');
  });
};