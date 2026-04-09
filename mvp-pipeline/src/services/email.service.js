const nodemailer = require('nodemailer');
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

class EmailService {
  constructor() {
    this.transporter = null;
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;

    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'localhost',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      } : undefined
    });

    this.initialized = true;
    logger.info('Email service initialized');
  }

  async send({ to, subject, payload, priority = 'normal' }) {
    await this.initialize();
    
    const timer = metrics.emailSendDuration.startTimer();
    
    try {
      const mailOptions = {
        from: process.env.EMAIL_FROM || 'noreply@dispatch.local',
        to,
        subject,
        text: this.formatPlainText(payload),
        html: this.formatHtml(payload),
        priority: priority === 'high' ? 'high' : 'normal',
        headers: {
          'X-Dispatch-Priority': priority,
          'X-Dispatch-Timestamp': new Date().toISOString()
        }
      };

      if (process.env.NODE_ENV === 'test' || process.env.EMAIL_DRY_RUN === 'true') {
        logger.info('Email send (dry run)', { to, subject });
        timer({ status: 'success' });
        return { 
          success: true, 
          details: 'Email sent (dry run)',
          messageId: `dry-run-${Date.now()}`
        };
      }

      const info = await this.transporter.sendMail(mailOptions);
      
      metrics.emailsSent.inc({ status: 'success' });
      timer({ status: 'success' });
      
      logger.info('Email sent', { to, messageId: info.messageId });
      
      return {
        success: true,
        details: 'Email delivered',
        messageId: info.messageId
      };
    } catch (err) {
      metrics.emailsSent.inc({ status: 'error' });
      timer({ status: 'error' });
      
      logger.error('Email send failed', { to, error: err.message });
      
      return {
        success: false,
        details: err.message,
        error: err.code
      };
    }
  }

  formatPlainText(payload) {
    if (typeof payload === 'string') return payload;
    if (Array.isArray(payload)) {
      return payload.map((item, i) => `Record ${i + 1}:\n${JSON.stringify(item, null, 2)}`).join('\n\n');
    }
    return JSON.stringify(payload, null, 2);
  }

  formatHtml(payload) {
    if (typeof payload === 'string') return `<pre>${payload}</pre>`;
    
    const styles = `
      <style>
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #4CAF50; color: white; }
        tr:nth-child(even) { background-color: #f2f2f2; }
      </style>
    `;

    if (Array.isArray(payload) && payload.length > 0) {
      const headers = Object.keys(payload[0]);
      const headerRow = headers.map(h => `<th>${h}</th>`).join('');
      const dataRows = payload.map(item => 
        `<tr>${headers.map(h => `<td>${item[h] ?? ''}</td>`).join('')}</tr>`
      ).join('');
      
      return `${styles}<table><thead><tr>${headerRow}</tr></thead><tbody>${dataRows}</tbody></table>`;
    }

    return `${styles}<pre>${JSON.stringify(payload, null, 2)}</pre>`;
  }

  async verify() {
    await this.initialize();
    try {
      await this.transporter.verify();
      return { status: 'healthy', message: 'SMTP connection verified' };
    } catch (err) {
      return { status: 'unhealthy', message: err.message };
    }
  }
}

module.exports = new EmailService();
