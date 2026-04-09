#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('=== Security Check Report ===\n');

const checks = [];
let exitCode = 0;

// Check 1: Environment variables
function checkEnvSecurity() {
  const envFile = path.join(__dirname, '..', '.env');
  const envExampleFile = path.join(__dirname, '..', '.env.example');
  
  if (fs.existsSync(envFile)) {
    const content = fs.readFileSync(envFile, 'utf8');
    const hasDefaultSecret = content.includes('your-secure-secret') || content.includes('changeme');
    if (hasDefaultSecret) {
      checks.push({ name: 'Default secrets', status: 'FAIL', message: 'Default secrets detected in .env' });
      exitCode = 1;
    } else {
      checks.push({ name: 'Default secrets', status: 'PASS', message: 'No default secrets in .env' });
    }
  } else {
    checks.push({ name: 'Environment file', status: 'WARN', message: '.env file not found' });
  }
}

// Check 2: Sensitive files in gitignore
function checkGitignore() {
  const gitignorePath = path.join(__dirname, '..', '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, 'utf8');
    const requiredPatterns = ['.env', 'logs/', 'node_modules/'];
    const missing = requiredPatterns.filter(p => !content.includes(p));
    
    if (missing.length > 0) {
      checks.push({ name: 'Gitignore patterns', status: 'FAIL', message: `Missing: ${missing.join(', ')}` });
      exitCode = 1;
    } else {
      checks.push({ name: 'Gitignore patterns', status: 'PASS', message: 'All sensitive patterns present' });
    }
  } else {
    checks.push({ name: 'Gitignore', status: 'WARN', message: '.gitignore not found' });
  }
}

// Check 3: Security dependencies
function checkSecurityDeps() {
  const packagePath = path.join(__dirname, '..', 'package.json');
  const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  
  const securityPackages = ['helmet', 'express-rate-limit', 'joi'];
  const missing = securityPackages.filter(p => !deps[p]);
  
  if (missing.length > 0) {
    checks.push({ name: 'Security packages', status: 'FAIL', message: `Missing: ${missing.join(', ')}` });
    exitCode = 1;
  } else {
    checks.push({ name: 'Security packages', status: 'PASS', message: 'All security packages present' });
  }
}

// Check 4: RBAC implementation
function checkRBAC() {
  const rbacPath = path.join(__dirname, '..', 'src', 'middleware', 'rbac.middleware.js');
  if (fs.existsSync(rbacPath)) {
    const content = fs.readFileSync(rbacPath, 'utf8');
    const hasRoleHierarchy = content.includes('ROLE_HIERARCHY');
    const hasPermissions = content.includes('PERMISSIONS');
    
    if (hasRoleHierarchy && hasPermissions) {
      checks.push({ name: 'RBAC implementation', status: 'PASS', message: 'Role hierarchy and permissions defined' });
    } else {
      checks.push({ name: 'RBAC implementation', status: 'FAIL', message: 'RBAC not fully implemented' });
      exitCode = 1;
    }
  } else {
    checks.push({ name: 'RBAC implementation', status: 'FAIL', message: 'RBAC middleware not found' });
    exitCode = 1;
  }
}

// Check 5: PII handling
function checkPIIHandling() {
  const piiPath = path.join(__dirname, '..', 'src', 'middleware', 'pii.middleware.js');
  if (fs.existsSync(piiPath)) {
    const content = fs.readFileSync(piiPath, 'utf8');
    const hasMasking = content.includes('maskPII') && content.includes('PII_PATTERNS');
    
    if (hasMasking) {
      checks.push({ name: 'PII handling', status: 'PASS', message: 'PII masking implemented' });
    } else {
      checks.push({ name: 'PII handling', status: 'FAIL', message: 'PII masking incomplete' });
      exitCode = 1;
    }
  } else {
    checks.push({ name: 'PII handling', status: 'FAIL', message: 'PII middleware not found' });
    exitCode = 1;
  }
}

// Check 6: Audit logging
function checkAuditLogging() {
  const auditPath = path.join(__dirname, '..', 'src', 'services', 'audit.service.js');
  if (fs.existsSync(auditPath)) {
    const content = fs.readFileSync(auditPath, 'utf8');
    const hasLogging = content.includes('log') && content.includes('query');
    
    if (hasLogging) {
      checks.push({ name: 'Audit logging', status: 'PASS', message: 'Audit service implemented' });
    } else {
      checks.push({ name: 'Audit logging', status: 'FAIL', message: 'Audit logging incomplete' });
      exitCode = 1;
    }
  } else {
    checks.push({ name: 'Audit logging', status: 'FAIL', message: 'Audit service not found' });
    exitCode = 1;
  }
}

// Run all checks
checkEnvSecurity();
checkGitignore();
checkSecurityDeps();
checkRBAC();
checkPIIHandling();
checkAuditLogging();

// Print results
console.log('Security Checks:');
console.log('-'.repeat(60));
checks.forEach(check => {
  const statusIcon = check.status === 'PASS' ? '✓' : check.status === 'FAIL' ? '✗' : '⚠';
  console.log(`${statusIcon} [${check.status}] ${check.name}`);
  console.log(`  ${check.message}`);
});

console.log('\n' + '='.repeat(60));
const passed = checks.filter(c => c.status === 'PASS').length;
const failed = checks.filter(c => c.status === 'FAIL').length;
const warned = checks.filter(c => c.status === 'WARN').length;

console.log(`Summary: ${passed} passed, ${failed} failed, ${warned} warnings`);
console.log('='.repeat(60));

process.exit(exitCode);
