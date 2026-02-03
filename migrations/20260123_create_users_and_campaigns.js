/**
 * Minimal migration creating users and campaigns tables.
 */
exports.up = async function(knex) {
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name').notNullable();
    t.string('email').notNullable().unique();
    t.string('password_hash').notNullable();
    t.text('bio');
    t.string('role').notNullable().defaultTo('user');
    t.timestamps(true, true);
  });

  await knex.schema.createTable('campaigns', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('creator_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('title').notNullable();
    t.text('short_description');
    t.bigInteger('goal_amount_cents').notNullable().defaultTo(0);
    t.bigInteger('raised_amount_cents').notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('USD');
    t.string('status').notNullable().defaultTo('draft');
    t.timestamp('deadline_at');
    t.timestamps(true, true);
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('campaigns');
  await knex.schema.dropTableIfExists('users');
};