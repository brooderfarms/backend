const Joi = require('joi');

/**
 * validateParams(schema)
 * Validates req.params using Joi schema and attaches validated params to req.paramsValidated
 */
module.exports = function(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.params, { abortEarly: false, stripUnknown: true });
    if (error) return res.status(400).json({ error: error.details.map(d => d.message).join(', ') });
    req.paramsValidated = value;
    next();
  };
};