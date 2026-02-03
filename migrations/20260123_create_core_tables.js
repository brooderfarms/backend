/**
 * Core tables: users, campaigns, categories, images, donations, comments, organizations, transfers
 */
exports.up = async function (knex) {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto";');

  // users
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name').notNullable();
    t.string('email').notNullable().unique();
    t.string('password_hash').notNullable();
    t.string('role').notNullable().defaultTo('user'); // user | admin
    t.string('account_type').notNullable().defaultTo('individual'); // individual | ngo | church | other
    t.boolean('is_approved').notNullable().defaultTo(true);
    t.string('stripe_account_id').nullable();
    t.timestamps(true, true);
  });

  // categories
  await knex.schema.createTable('categories', (t) => {
    t.increments('id').primary();
    t.string('name').notNullable();
    t.string('slug').notNullable().unique();
    t.timestamps(true, true);
  });

  // organizations
  await knex.schema.createTable('organizations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name').notNullable();
    t.string('type').notNullable().defaultTo('ngo');
    t.string('paystack_recipient_code').nullable();
    t.string('stripe_account_id').nullable();
    t.boolean('is_approved').notNullable().defaultTo(false);
    t.uuid('approved_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('approved_at').nullable();
    t.jsonb('bank_details').nullable();
    t.jsonb('metadata').nullable();
    t.timestamps(true, true);
  });

  // campaigns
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
    t.boolean('is_organization').notNullable().defaultTo(false);
    t.uuid('organization_id').nullable().references('id').inTable('organizations').onDelete('SET NULL');
    t.integer('category_id').nullable().references('id').inTable('categories').onDelete('SET NULL');
    t.timestamps(true, true);
  });

  // images
  await knex.schema.createTable('images', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').nullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.string('url').notNullable();
    t.string('type').nullable();
    t.timestamps(true, true);
  });

  // donations
  await knex.schema.createTable('donations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.bigInteger('amount_cents').notNullable();
    t.bigInteger('fee_cents').notNullable().defaultTo(0);
    t.string('currency', 3).notNullable().defaultTo('NGN');
    t.string('provider').notNullable(); // stripe | paystack
    t.string('provider_reference');
    t.string('status').notNullable().defaultTo('pending'); // pending|succeeded|failed|refunded
    t.jsonb('meta').nullable();
    t.timestamps(true, true);
  });

  // comments
  await knex.schema.createTable('comments', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.uuid('author_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.text('content').notNullable();
    t.timestamps(true, true);
  });

  // transfers (record paystack transfer attempts)
  await knex.schema.createTable('transfers', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('donation_id').notNullable().references('id').inTable('donations').onDelete('CASCADE');
    t.uuid('organization_id').nullable().references('id').inTable('organizations').onDelete('SET NULL');
    t.string('provider').notNullable(); // paystack
    t.string('provider_reference').nullable();
    t.bigInteger('amount_cents').notNullable();
    t.string('status').notNullable().defaultTo('pending'); // pending|succeeded|failed
    t.jsonb('response').nullable();
    t.timestamps(true, true);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('transfers');
  await knex.schema.dropTableIfExists('comments');
  await knex.schema.dropTableIfExists('donations');
  await knex.schema.dropTableIfExists('images');
  await knex.schema.dropTableIfExists('campaigns');
  await knex.schema.dropTableIfExists('organizations');
  await knex.schema.dropTableIfExists('categories');
  await knex.schema.dropTableIfExists('users');
};