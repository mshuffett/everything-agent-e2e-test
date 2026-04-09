const Joi = require('joi');

const ingestionSchema = Joi.object({
  source: Joi.string().required().max(100),
  records: Joi.array().items(
    Joi.object({
      id: Joi.string().required(),
      type: Joi.string().optional(),
      data: Joi.any().optional()
    }).unknown(true)
  ).min(1).max(10000).required(),
  metadata: Joi.object().optional(),
  priority: Joi.string().valid('low', 'normal', 'high').default('normal')
});

const dispatchSchema = Joi.object({
  ingestionId: Joi.string().uuid().optional(),
  destination: Joi.string().required().max(500),
  destinationType: Joi.string().valid('email', 'webhook', 'queue').default('email'),
  payload: Joi.any().when('ingestionId', {
    is: Joi.exist(),
    then: Joi.optional(),
    otherwise: Joi.required()
  }),
  priority: Joi.string().valid('low', 'normal', 'high').default('normal'),
  scheduledAt: Joi.date().iso().optional(),
  retryPolicy: Joi.object({
    maxRetries: Joi.number().integer().min(0).max(10).default(3),
    retryDelay: Joi.number().integer().min(1000).max(3600000).default(60000)
  }).optional()
});

const userSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  roles: Joi.array().items(
    Joi.string().valid('admin', 'operator', 'auditor', 'viewer')
  ).default(['viewer']),
  name: Joi.string().max(200).optional()
});

const auditQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(1000).default(50),
  action: Joi.string().optional(),
  userId: Joi.string().optional(),
  resourceId: Joi.string().optional(),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().optional()
});

function validateIngestion(data) {
  return ingestionSchema.validate(data, { abortEarly: false, stripUnknown: true });
}

function validateDispatch(data) {
  return dispatchSchema.validate(data, { abortEarly: false, stripUnknown: true });
}

function validateUser(data) {
  return userSchema.validate(data, { abortEarly: false, stripUnknown: true });
}

function validateAuditQuery(data) {
  return auditQuerySchema.validate(data, { abortEarly: false, stripUnknown: true });
}

function createValidator(schema) {
  return (data) => schema.validate(data, { abortEarly: false, stripUnknown: true });
}

module.exports = {
  validateIngestion,
  validateDispatch,
  validateUser,
  validateAuditQuery,
  createValidator,
  schemas: {
    ingestion: ingestionSchema,
    dispatch: dispatchSchema,
    user: userSchema,
    auditQuery: auditQuerySchema
  }
};
