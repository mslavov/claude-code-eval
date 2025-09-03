const fs = require('fs-extra');
const path = require('path');

async function setupProviderAndAssertions(cwd) {
  const providerSrc = path.join(__dirname, '..', 'providers', 'claudeCodeProvider.js');
  const assertionSrc = path.join(__dirname, '..', 'assertions', 'fileChanges.js');
  
  const providerDest = path.join(cwd, 'providers', 'claudeCodeProvider.js');
  const assertionDest = path.join(cwd, 'assertions', 'fileChanges.js');
  
  // Copy provider if it doesn't exist or is outdated
  if (!fs.existsSync(providerDest)) {
    await fs.copy(providerSrc, providerDest);
    console.log('Copied Claude Code provider');
  }
  
  // Copy assertion if it doesn't exist or is outdated
  if (!fs.existsSync(assertionDest)) {
    await fs.copy(assertionSrc, assertionDest);
    console.log('Copied file change assertions');
  }
}

module.exports = {
  setupProviderAndAssertions
};