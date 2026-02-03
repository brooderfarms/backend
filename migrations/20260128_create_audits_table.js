/**
 * Create audits table to store admin and system actions for traceability.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('audits', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('actor_id').nullable().references('id').inTable('users').onDelete('SET NULL'); // who performed action
    t.string('action').notNullable(); // e.g., 'promote_user', 'stripe_onboard_created'
    t.string('target_type').nullable(); // 'user' | 'organization' | 'donation' etc.
    t.string('target_id').nullable(); // id string (uuid or other)
    t.jsonb('meta').nullable();
    t.timestamps(true, true);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('audits');
};