const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

const PII_PATTERNS = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  phone: /\b(\+?1[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g,
  ssn: /\b\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/g,
  creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
  ipAddress: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
  dateOfBirth: /\b(0?[1-9]|1[0-2])[\/\-](0?[1-9]|[12]\d|3[01])[\/\-](19|20)\d{2}\b/g
};

const PII_FIELD_NAMES = [
  'ssn', 'socialSecurityNumber', 'social_security_number',
  'password', 'pwd', 'pass',
  'creditCard', 'credit_card', 'cardNumber', 'card_number',
  'cvv', 'cvc', 'securityCode',
  'dob', 'dateOfBirth', 'date_of_birth', 'birthDate', 'birth_date',
  'phone', 'phoneNumber', 'phone_number', 'mobile', 'cell',
  'address', 'streetAddress', 'street_address',
  'bankAccount', 'bank_account', 'accountNumber', 'account_number',
  'routingNumber', 'routing_number'
];

function maskPII(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    const { maskedData, piiDetected } = maskObject(req.body);
    req.originalBody = req.body;
    req.body = maskedData;
    req.piiDetected = piiDetected;

    if (piiDetected.length > 0) {
      metrics.piiDetected.inc({ count: piiDetected.length });
      logger.info('PII detected and masked', {
        fields: piiDetected.map(p => p.field),
        path: req.path
      });
    }
  }
  next();
}

function maskObject(obj, path = '') {
  const piiDetected = [];
  
  if (obj === null || obj === undefined) {
    return { maskedData: obj, piiDetected };
  }

  if (Array.isArray(obj)) {
    const maskedArray = obj.map((item, index) => {
      const result = maskObject(item, `${path}[${index}]`);
      piiDetected.push(...result.piiDetected);
      return result.maskedData;
    });
    return { maskedData: maskedArray, piiDetected };
  }

  if (typeof obj !== 'object') {
    const { masked, detected } = maskString(String(obj), path);
    if (detected.length > 0) {
      piiDetected.push(...detected);
    }
    return { maskedData: masked, piiDetected };
  }

  const maskedData = {};
  for (const [key, value] of Object.entries(obj)) {
    const fieldPath = path ? `${path}.${key}` : key;
    
    // Check if field name suggests PII
    if (PII_FIELD_NAMES.some(piiField => 
      key.toLowerCase().includes(piiField.toLowerCase())
    )) {
      maskedData[key] = maskValue(value);
      piiDetected.push({ field: fieldPath, type: 'field_name_match' });
      continue;
    }

    if (typeof value === 'object') {
      const result = maskObject(value, fieldPath);
      maskedData[key] = result.maskedData;
      piiDetected.push(...result.piiDetected);
    } else if (typeof value === 'string') {
      const { masked, detected } = maskString(value, fieldPath);
      maskedData[key] = masked;
      piiDetected.push(...detected);
    } else {
      maskedData[key] = value;
    }
  }

  return { maskedData, piiDetected };
}

function maskString(str, field) {
  const detected = [];
  let masked = str;

  for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
    const matches = str.match(pattern);
    if (matches) {
      detected.push({ field, type, count: matches.length });
      masked = masked.replace(pattern, (match) => maskByType(match, type));
    }
  }

  return { masked, detected };
}

function maskByType(value, type) {
  switch (type) {
    case 'email':
      const [local, domain] = value.split('@');
      return `${local[0]}***@${domain}`;
    case 'phone':
      return value.replace(/\d(?=\d{4})/g, '*');
    case 'ssn':
      return '***-**-' + value.slice(-4);
    case 'creditCard':
      return '**** **** **** ' + value.slice(-4);
    case 'ipAddress':
      return value.split('.').map((_, i) => i < 2 ? '***' : _).join('.');
    default:
      return '***MASKED***';
  }
}

function maskValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.length <= 4) return '****';
    return '****' + value.slice(-4);
  }
  if (typeof value === 'number') return 0;
  if (typeof value === 'object') return '***REDACTED***';
  return '***MASKED***';
}

function sanitizeForLogging(obj, depth = 0) {
  if (depth > 10) return '[MAX_DEPTH]';
  if (obj === null || obj === undefined) return obj;
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForLogging(item, depth + 1));
  }

  if (typeof obj !== 'object') {
    return obj;
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (PII_FIELD_NAMES.some(piiField => 
      key.toLowerCase().includes(piiField.toLowerCase())
    )) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object') {
      sanitized[key] = sanitizeForLogging(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

function createPIIReport(data) {
  const { piiDetected } = maskObject(data);
  return {
    hasPII: piiDetected.length > 0,
    detections: piiDetected,
    summary: piiDetected.reduce((acc, d) => {
      acc[d.type] = (acc[d.type] || 0) + 1;
      return acc;
    }, {})
  };
}

module.exports = {
  maskPII,
  maskObject,
  maskString,
  maskValue,
  sanitizeForLogging,
  createPIIReport,
  PII_PATTERNS,
  PII_FIELD_NAMES
};
