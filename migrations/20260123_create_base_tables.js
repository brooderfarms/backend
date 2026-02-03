/**
 * Creates extensions and core tables: users, campaigns, donations, images.
 */
exports.up = async function (knex) {
  // Enable uuid generation (pgcrypto)
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto";');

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
    t.text('long_description');
    t.bigInteger('goal_amount_cents').notNullable().defaultTo(0);
    t.bigInteger('raised_amount_cents').notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('NGN');
    t.string('status').notNullable().defaultTo('draft'); // draft, active, closed
    t.timestamp('deadline_at');
    t.timestamps(true, true);
  });

  await knex.schema.createTable('donations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.bigInteger('amount_cents').notNullable();
    t.bigInteger('fee_cents').notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('NGN');
    t.string('provider').notNullable(); // 'stripe' or 'paystack'
    t.string('provider_reference'); // paymentIntent id / paystack reference
    t.string('status').notNullable().defaultTo('pending'); // pending, succeeded, failed, refunded
    t.jsonb('meta');
    t.timestamps(true, true);
  });

  await knex.schema.createTable('images', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').nullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.string('url').notNullable();
    t.string('type'); // cover, gallery
    t.timestamps(true, true);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('images');
  await knex.schema.dropTableIfExists('donations');
  await knex.schema.dropTableIfExists('campaigns');
  await knex.schema.dropTableIfExists('users');
};