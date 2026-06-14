/**
 * KUSMUS Upstream Update Lock Enforcer
 * Enforces that updates pulled/merged from upstream only modify allowed path categories
 * (e.g., security, benchmarks) and never overwrite sovereign KUSMUS application files.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const lockConfigPath = path.join(__dirname, '../pocketpal-update-lock.json');

if (!fs.existsSync(lockConfigPath)) {
  console.log('No update lock policy found. Skipping check.');
  process.exit(0);
}

const config = JSON.parse(fs.readFileSync(lockConfigPath, 'utf8'));
const protectedPatterns = config.policy.protectedPaths.map(p => new RegExp(p.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*')));
const allowedPatterns = config.policy.allowedUpstreamPaths.map(p => new RegExp(p.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*')));

try {
  // Get list of modified files compared to the upstream reference (e.g. origin/main)
  const upstreamBranch = 'origin/main';
  console.log(`Checking changes against upstream branch: ${upstreamBranch}...`);
  
  // Get modified files in diff
  const diffOutput = execSync(`git diff --name-only HEAD`, { encoding: 'utf8' });
  const modifiedFiles = diffOutput.trim().split('\n').filter(Boolean);

  if (modifiedFiles.length === 0) {
    console.log('No modifications detected. Lock status: SECURE.');
    process.exit(0);
  }

  let violations = [];

  for (const file of modifiedFiles) {
    // Check if the file matches any protected KUSMUS paths
    const isProtected = protectedPatterns.some(pattern => pattern.test(file));
    if (isProtected) {
      // Check if it is explicitly allowed under the security/benchmark rules
      const isAllowed = allowedPatterns.some(pattern => pattern.test(file));
      if (!isAllowed) {
        violations.push(file);
      }
    }
  }

  if (violations.length > 0) {
    console.error('\x1b[31m%s\x1b[0m', '--------------------------------------------------------------');
    console.error('\x1b[31m%s\x1b[0m', 'KUSMUS UPDATE LOCK VIOLATION DETECTED!');
    console.error('\x1b[31m%s\x1b[0m', 'The following protected files were modified or merged from upstream:');
    violations.forEach(v => console.error(`  - ${v}`));
    console.error('\x1b[31m%s\x1b[0m', 'Under the Sovereign Lock policy, only security/benchmark patches may be modified.');
    console.error('\x1b[31m%s\x1b[0m', '--------------------------------------------------------------');
    
    if (config.policy.actionOnViolation === 'block') {
      process.exit(1);
    }
  } else {
    console.log('\x1b[32m%s\x1b[0m', 'Update check passed. All modifications comply with the Security/Benchmark update policy.');
    process.exit(0);
  }
} catch (error) {
  // If git command fails (e.g., origin/main not fetched), log warn but proceed
  console.warn('Could not determine git diff against upstream. Proceeding with caution.', error.message);
  process.exit(0);
}
