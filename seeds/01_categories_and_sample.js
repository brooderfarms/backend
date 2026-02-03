const faker = require('faker');

exports.seed = async function (knex) {
  // Deletes ALL existing entries
  await knex('comments').del().catch(() => {});
  await knex('images').del().catch(() => {});
  await knex('donations').del().catch(() => {});
  await knex('campaigns').del().catch(() => {});
  await knex('organizations').del().catch(() => {});
  await knex('users').del().catch(() => {});
  await knex('categories').del().catch(() => {});

  // categories
  const categories = [
    { name: 'Medical', slug: 'medical' },
    { name: 'Emergency', slug: 'emergency' },
    { name: 'Education', slug: 'education' },
    { name: 'Community', slug: 'community' },
    { name: 'Creative', slug: 'creative' }
  ];
  await knex('categories').insert(categories);

  // sample organization
  const [org] = await knex('organizations').insert({
    name: 'Helping Hands NGO',
    type: 'ngo',
    paystack_recipient_code: null,
    stripe_account_id: null
  }).returning('*');

  // sample user
  const [user] = await knex('users').insert({
    name: 'Demo User',
    email: 'demo@local',
    password_hash: '$2b$10$invalidplaceholderhash0000000000000000000000000000',
    account_type: 'individual',
    is_approved: true,
    role: 'user'
  }).returning('*');

  // sample campaign linked to organization
  const [campaign] = await knex('campaigns').insert({
    creator_id: user.id,
    title: 'Sample community fundraiser (NGO)',
    short_description: 'Help fund our NGO project',
    long_description: 'Long story about the NGO project...',
    goal_amount_cents: 5000000,
    raised_amount_cents: 0,
    currency: 'NGN',
    status: 'active',
    category_id: 4,
    is_organization: true,
    organization_id: org.id
  }).returning('*');

  // sample image
  await knex('images').insert({
    campaign_id: campaign.id,
    url: 'https://placehold.co/600x400',
    type: 'cover'
  });
};