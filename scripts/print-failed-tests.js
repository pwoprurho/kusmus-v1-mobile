const fs = require('fs');
const path = require('path');

try {
  const resultsPath = path.join(__dirname, '../test-results.json');
  if (!fs.existsSync(resultsPath)) {
    console.log('No test-results.json found. Skipping summary.');
    process.exit(0);
  }

  const data = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
  const failed = [];

  if (data.testResults) {
    data.testResults.forEach(suite => {
      const suiteName = path.relative(path.join(__dirname, '..'), suite.name);
      suite.assertionResults.forEach(result => {
        if (result.status === 'failed') {
          failed.push({
            suite: suiteName,
            title: result.fullName || result.title,
            messages: result.failureMessages ? result.failureMessages.join('\n') : 'No error message.'
          });
        }
      });
    });
  }

  if (failed.length > 0) {
    console.log('\n======================================================================');
    console.log(' ❌  DETAILED SUMMARY OF FAILED JEST TESTS (LISTED AT THE BOTTOM)');
    console.log('======================================================================\n');
    
    failed.forEach((f, idx) => {
      console.log(`[${idx + 1}] 📄 Test Suite: ${f.suite}`);
      console.log(`    🛑 Test Name:  ${f.title}`);
      console.log('    🚨 Failure Details:');
      console.log(f.messages.split('\n').map(line => '      ' + line).join('\n'));
      console.log('\n----------------------------------------------------------------------\n');
    });
    console.log(`Total: ${failed.length} failed tests.`);
  } else {
    console.log('All tests passed successfully.');
  }
} catch (e) {
  console.error('Failed to parse test results:', e);
}
