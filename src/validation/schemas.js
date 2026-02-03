const Joi = require('joi');

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(120).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  account_type: Joi.string().valid('individual','ngo','church','other').default('individual')
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const createCampaignSchema = Joi.object({
  title: Joi.string().min(3).max(200).required(),
  short_description: Joi.string().max(500).allow('', null),
  long_description: Joi.string().allow('', null),
  goal_amount_cents: Joi.number().integer().min(0).required(),
  currency: Joi.string().length(3).uppercase().default('NGN'),
  is_organization: Joi.boolean().default(false),
  organization_id: Joi.string().guid({ version: 'uuidv4' }).allow(null)
});

const stripeCreatePI = Joi.object({
  campaignId: Joi.string().guid({ version: 'uuidv4' }).required(),
  amount_cents: Joi.number().integer().min(1).required(),
  currency: Joi.string().length(3).uppercase().default('NGN')
});

const paystackInit = Joi.object({
  campaignId: Joi.string().guid({ version: 'uuidv4' }).required(),
  amount_cents: Joi.number().integer().min(1).required(),
  email: Joi.string().email().required()
});

module.exports = { registerSchema, loginSchema, createCampaignSchema, stripeCreatePI, paystackInit };