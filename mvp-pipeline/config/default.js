module.exports = {
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development'
  },
  
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    jwtExpiry: process.env.JWT_EXPIRY || '1h',
    refreshWindow: 7 * 24 * 60 * 60 * 1000 // 7 days
  },
  
  security: {
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
      max: parseInt(process.env.RATE_LIMIT_MAX || '100')
    },
    cors: {
      origins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000']
    }
  },
  
  email: {
    host: process.env.SMTP_HOST || 'localhost',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    } : null,
    from: process.env.EMAIL_FROM || 'noreply@dispatch.local',
    dryRun: process.env.EMAIL_DRY_RUN === 'true'
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    auditRetentionDays: parseInt(process.env.AUDIT_RETENTION_DAYS || '90')
  },
  
  reliability: {
    ingestion: {
      maxRecords: 10000,
      maxPayloadSize: '10mb'
    },
    dispatch: {
      retry: {
        maxAttempts: 3,
        baseDelay: 1000,
        maxDelay: 60000
      }
    }
  }
};
