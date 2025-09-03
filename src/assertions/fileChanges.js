module.exports = (output, context) => {
  const metadata = context.providerResponse?.metadata;
  const vars = context.vars || {};
  
  if (!metadata) {
    return { 
      pass: false, 
      score: 0, 
      reason: 'No provider metadata available' 
    };
  }

  const created = new Set(metadata.changed?.created || []);
  const modified = new Set(metadata.changed?.modified || []);
  const contents = metadata.fileContents || {};

  // Helper: check if all expected items are present in actual set
  const allPresent = (expected = [], actualSet) => {
    if (expected.length === 0) return true;
    return expected.every(item => actualSet.has(item));
  };

  // 1) Check expected created files
  const expectedCreated = vars.expectedCreated || [];
  const createdOk = allPresent(expectedCreated, created);

  // 2) Check expected modified files  
  const expectedModified = vars.expectedModified || [];
  const modifiedOk = allPresent(expectedModified, modified);

  // 3) Check expected content in files
  let contentOk = true;
  const contentFailures = [];
  const expectedContains = vars.expectedContains || {};
  
  for (const [file, mustContain] of Object.entries(expectedContains)) {
    const fileContent = contents[file];
    const hasContent = typeof fileContent === 'string' && fileContent.includes(mustContain);
    
    if (!hasContent) {
      contentOk = false;
      contentFailures.push(`File ${file} missing expected content: "${mustContain}"`);
    }
  }

  // 4) Check expected output patterns (for sub-agents or specific commands)
  let outputOk = true;
  const outputFailures = [];
  const expectedOutput = vars.expectedOutput;
  
  if (expectedOutput) {
    const outputLower = output.toLowerCase();
    const expectedLower = expectedOutput.toLowerCase();
    
    if (!outputLower.includes(expectedLower)) {
      outputOk = false;
      outputFailures.push(`Output missing expected pattern: "${expectedOutput}"`);
    }
  }

  // 5) Check for command execution success (no errors)
  let executionOk = true;
  const executionFailures = [];
  
  if (metadata.stderr || context.providerResponse?.error) {
    executionOk = false;
    executionFailures.push('Command execution had errors');
  }

  // Combine all checks
  const allChecksPass = createdOk && modifiedOk && contentOk && outputOk && executionOk;
  
  // Collect failure reasons
  const failures = [];
  if (!createdOk) {
    const missing = expectedCreated.filter(f => !created.has(f));
    failures.push(`Expected created files not found: ${missing.join(', ')}`);
  }
  if (!modifiedOk) {
    const missing = expectedModified.filter(f => !modified.has(f));
    failures.push(`Expected modified files not found: ${missing.join(', ')}`);
  }
  if (!contentOk) {
    failures.push(...contentFailures);
  }
  if (!outputOk) {
    failures.push(...outputFailures);
  }
  if (!executionOk) {
    failures.push(...executionFailures);
  }

  // Calculate score based on individual check success
  const checks = [createdOk, modifiedOk, contentOk, outputOk, executionOk];
  const passedChecks = checks.filter(Boolean).length;
  const score = passedChecks / checks.length;

  return {
    pass: allChecksPass,
    score,
    reason: failures.length > 0 ? failures.join('; ') : 'All checks passed',
    metadata: {
      created: Array.from(created),
      modified: Array.from(modified),
      command: metadata.command,
      subAgent: metadata.subAgent
    }
  };
};