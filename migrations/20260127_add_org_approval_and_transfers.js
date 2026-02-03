/**
 * Add approval fields & bank_details to organizations and create transfers table.
 */
exports.up = async function (knex) {
  // add approval fields and bank_details json column to organizations
  await knex.schema.alterTable('organizations', (t) => {
    if (!t.hasColumn) {
      // Some knex drivers don't support hasColumn on alterTable callback; this is best-effort.
    }
    t.boolean('is_approved').notNullable().defaultTo(false);
    t.uuid('approved_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('approved_at').nullable();
    t.jsonb('bank_details').nullable(); // store name/account_number/bank_code/currency (admin-provided)
  });

  // create transfers table to record Paystack transfer attempts
  await knex.schema.createTable('transfers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('donation_id').notNullable().references('id').inTable('donations').onDelete('CASCADE');
    t.uuid('organization_id').nullable().references('id').inTable('organizations').onDelete('SET NULL');
    t.string('provider').notNullable(); // 'paystack'
    t.string('provider_reference').nullable(); // paystack transfer id or reference
    t.bigInteger('amount_cents').notNullable();
    t.string('status').notNullable().defaultTo('pending'); // pending, succeeded, failed
    t.jsonb('response').nullable();
    t.timestamps(true, true);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('transfers');

  await knex.schema.alterTable('organizations', (t) => {
    t.dropColumn('is_approved');
    t.dropColumn('approved_by');
    t.dropColumn('approved_at');
    t.dropColumn('bank_details');
  });
};