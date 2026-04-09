const { maskPII, maskObject, maskString, createPIIReport, PII_PATTERNS } = require('../../src/middleware/pii.middleware');

describe('PII Middleware', () => {
  describe('maskString', () => {
    it('should mask email addresses', () => {
      const { masked, detected } = maskString('Contact: john.doe@example.com', 'field');
      
      expect(masked).toContain('j***@example.com');
      expect(detected).toHaveLength(1);
      expect(detected[0].type).toBe('email');
    });

    it('should mask phone numbers', () => {
      const { masked, detected } = maskString('Call me at 555-123-4567', 'field');
      
      expect(masked).toContain('***-***-4567');
      expect(detected.some(d => d.type === 'phone')).toBe(true);
    });

    it('should mask SSN', () => {
      const { masked, detected } = maskString('SSN: 123-45-6789', 'field');
      
      expect(masked).toContain('***-**-6789');
      expect(detected.some(d => d.type === 'ssn')).toBe(true);
    });

    it('should mask credit card numbers', () => {
      const { masked, detected } = maskString('Card: 4111-1111-1111-1111', 'field');
      
      expect(masked).toContain('**** **** **** 1111');
      expect(detected.some(d => d.type === 'creditCard')).toBe(true);
    });

    it('should mask multiple PII types in one string', () => {
      const input = 'Email: test@test.com, Phone: 555-123-4567';
      const { masked, detected } = maskString(input, 'field');
      
      expect(detected.length).toBeGreaterThanOrEqual(2);
      expect(masked).not.toContain('test@test.com');
    });
  });

  describe('maskObject', () => {
    it('should recursively mask nested objects', () => {
      const obj = {
        user: {
          name: 'John',
          email: 'john@example.com',
          contact: {
            phone: '555-123-4567'
          }
        }
      };

      const { maskedData, piiDetected } = maskObject(obj);

      expect(maskedData.user.email).toContain('***@');
      expect(piiDetected.length).toBeGreaterThanOrEqual(2);
    });

    it('should mask arrays of data', () => {
      const arr = [
        { email: 'a@test.com' },
        { email: 'b@test.com' }
      ];

      const { maskedData, piiDetected } = maskObject(arr);

      expect(maskedData[0].email).toContain('***@');
      expect(maskedData[1].email).toContain('***@');
    });

    it('should mask fields with PII-indicative names', () => {
      const obj = {
        socialSecurityNumber: '123-45-6789',
        password: 'supersecret123',
        creditCard: '4111111111111111'
      };

      const { maskedData, piiDetected } = maskObject(obj);

      expect(maskedData.password).toMatch(/^\*{4}/);
      expect(maskedData.socialSecurityNumber).toMatch(/^\*{4}/);
      expect(piiDetected.some(d => d.type === 'field_name_match')).toBe(true);
    });
  });

  describe('maskPII middleware', () => {
    it('should mask PII in request body', () => {
      const req = {
        body: {
          customerEmail: 'customer@example.com',
          data: { phone: '555-123-4567' }
        }
      };
      const res = {};
      const next = jest.fn();

      maskPII(req, res, next);

      expect(req.body.customerEmail).toContain('***@');
      expect(req.originalBody).toBeDefined();
      expect(req.piiDetected).toBeDefined();
      expect(next).toHaveBeenCalled();
    });

    it('should handle requests without body', () => {
      const req = {};
      const res = {};
      const next = jest.fn();

      maskPII(req, res, next);

      expect(next).toHaveBeenCalled();
    });
  });

  describe('createPIIReport', () => {
    it('should generate a summary report', () => {
      const data = {
        email: 'test@test.com',
        ssn: '123-45-6789',
        records: [
          { phone: '555-123-4567' }
        ]
      };

      const report = createPIIReport(data);

      expect(report.hasPII).toBe(true);
      expect(report.detections.length).toBeGreaterThan(0);
      expect(report.summary).toBeDefined();
    });

    it('should report no PII for clean data', () => {
      const data = {
        name: 'Product A',
        quantity: 10,
        status: 'active'
      };

      const report = createPIIReport(data);

      expect(report.hasPII).toBe(false);
      expect(report.detections).toHaveLength(0);
    });
  });

  describe('PII_PATTERNS', () => {
    it('should match valid email patterns', () => {
      const validEmails = ['test@example.com', 'user.name+tag@domain.co.uk'];
      validEmails.forEach(email => {
        expect(email.match(PII_PATTERNS.email)).toBeTruthy();
      });
    });

    it('should match valid phone patterns', () => {
      const validPhones = ['555-123-4567', '(555) 123-4567', '+1 555 123 4567'];
      validPhones.forEach(phone => {
        expect(phone.match(PII_PATTERNS.phone)).toBeTruthy();
      });
    });
  });
});
