const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Running postinstall script...');

// 1. Run patch-package
try {
  console.log('Running patch-package...');
  execSync('npx patch-package', { stdio: 'inherit' });
} catch (error) {
  console.error('Failed to run patch-package:', error);
  process.exit(1);
}

// 2. Setup OpenCL headers
const openclHeadersDir = path.join('node_modules', 'llama.rn', 'third_party', 'OpenCL-Headers');

if (!fs.existsSync(openclHeadersDir)) {
  console.log('Cloning OpenCL headers for llama.rn build from source...');
  fs.mkdirSync(path.join('node_modules', 'llama.rn', 'third_party'), { recursive: true });
  try {
    execSync(`git clone --depth 1 https://github.com/KhronosGroup/OpenCL-Headers.git "${openclHeadersDir}"`, { stdio: 'inherit' });
    console.log('OpenCL headers cloned successfully.');
  } catch (error) {
    console.error('Failed to clone OpenCL headers:', error);
    process.exit(1);
  }
} else {
  console.log('OpenCL headers already present.');
}

console.log('Postinstall completed successfully.');
