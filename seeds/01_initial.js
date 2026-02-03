exports.seed = async function (knex) {
  // seed categories and a demo admin user
  await knex('categories').del().catch(() => {});
  await knex('users').del().catch(() => {});
  await knex('organizations').del().catch(() => {});
  await knex('campaigns').del().catch(() => {});
  await knex('images').del().catch(() => {});
  await knex('donations').del().catch(() => {});
  await knex('transfers').del().catch(() => {});

  await knex('categories').insert([
    { name: 'Medical', slug: 'medical' },
    { name: 'Education', slug: 'education' },
    { name: 'Emergency', slug: 'emergency' }
  ]);

  const bcrypt = require('bcrypt');
  const hash = await bcrypt.hash('adminpass', 10);
  await knex('users').insert({
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Admin',
    email: 'admin@local',
    password_hash: hash,
    role: 'admin',
    account_type: 'individual',
    is_approved: true
  });
};