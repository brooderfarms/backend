/**
 * Create organizations table, add organization fields to campaigns,
 * and add is_approved to users.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('organizations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name').notNullable();
    t.string('type').notNullable().defaultTo('ngo'); // ngo, church, org, etc.
    t.string('paystack_recipient_code').nullable();
    t.string('stripe_account_id').nullable(); // optional Stripe connected account
    t.text('metadata'); // JSON or notes
    t.timestamps(true, true);
  });

  // add campaign organization fields
  await knex.schema.alterTable('campaigns', (t) => {
    t.boolean('is_organization').notNullable().defaultTo(false);
    t.uuid('organization_id').nullable().references('id').inTable('organizations').onDelete('SET NULL');
  });

  // add is_approved to users
  await knex.schema.alterTable('users', (t) => {
    t.boolean('is_approved').notNullable().defaultTo(true);
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('campaigns', (t) => {
    t.dropColumn('is_organization');
    t.dropColumn('organization_id');
  });

  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('is_approved');
  });

  await knex.schema.dropTableIfExists('organizations');
};