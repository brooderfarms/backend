/**
 * Add categories and comments tables
 */
exports.up = async function (knex) {
  await knex.schema.createTable('categories', (t) => {
    t.increments('id').primary();
    t.string('name').notNullable();
    t.string('slug').notNullable().unique();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('comments', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('campaign_id').notNullable().references('id').inTable('campaigns').onDelete('CASCADE');
    t.uuid('author_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    t.text('content').notNullable();
    t.timestamps(true, true);
  });

  // Add category_id to campaigns (nullable)
  await knex.schema.alterTable('campaigns', (t) => {
    t.integer('category_id').nullable().references('id').inTable('categories').onDelete('SET NULL');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('campaigns', (t) => {
    t.dropColumn('category_id');
  });
  await knex.schema.dropTableIfExists('comments');
  await knex.schema.dropTableIfExists('categories');
};