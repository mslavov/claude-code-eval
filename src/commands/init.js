const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const YAML = require('yaml');

const PROMPTFOO_CONFIG_TEMPLATE = `# Claude Code Evaluation Configuration
description: "Claude Code slash commands and sub-agents evaluation"

prompts:
  - "{{prompt}}"

providers:
  - id: file://providers/claudeCodeProvider.js
    label: "Claude Code (headless)"
    config:
      model: claude-sonnet-4-20250514
      maxTurns: 3
      permissionMode: plan
      allowedTools: ["Read", "Write", "Edit", "Grep", "Glob", "LS"]

tests:
  - file://tests/cases.yaml

defaultTest:
  assert:
    - type: javascript
      value: file://assertions/fileChanges.js

commandLineOptions:
  table: true
  verbose: false
`;

const SAMPLE_TEST_CASES = `# Sample test cases for Claude Code commands
# Modify these examples to match your actual slash commands

- description: "Test format command on TypeScript file"
  vars:
    command: "/format"
    args: ["--style", "prettier"]
    prompt: "Format the TypeScript code using the /format command"
    files: ["src/example.ts"]
    expectedModified: ["src/example.ts"]
    
- description: "Test lint command"
  vars:
    command: "/lint"
    args: ["--fix"]
    prompt: "Run the linter and fix issues using /lint command"
    files: ["src/code.js"]
    expectedModified: ["src/code.js"]
    
- description: "Test sub-agent delegation"
  vars:
    prompt: "Use the code-reviewer sub-agent to review this function"
    subAgent: "code-reviewer"
    files: ["src/function.js"]
    expectedModified: []
    expectedOutput: "review"
`;

async function initCommand(options) {
  const cwd = process.cwd();
  
  console.log(chalk.blue('Initializing Claude Code evaluation setup...'));
  
  // Check if already initialized
  const configPath = path.join(cwd, 'promptfooconfig.yaml');
  if (fs.existsSync(configPath) && !options.force) {
    throw new Error('Already initialized. Use --force to overwrite.');
  }
  
  // Create directory structure
  const dirs = [
    'tests',
    'providers', 
    'assertions'
  ];
  
  for (const dir of dirs) {
    const dirPath = path.join(cwd, dir);
    await fs.ensureDir(dirPath);
    console.log(chalk.gray(`Created directory: ${dir}/`));
  }
  
  // Create promptfoo config
  await fs.writeFile(configPath, PROMPTFOO_CONFIG_TEMPLATE);
  console.log(chalk.gray('Created promptfooconfig.yaml'));
  
  // Create sample test cases
  const testCasesPath = path.join(cwd, 'tests', 'cases.yaml');
  await fs.writeFile(testCasesPath, SAMPLE_TEST_CASES);
  console.log(chalk.gray('Created tests/cases.yaml with samples'));
  
  // Copy provider and assertions (will be created in next steps)
  console.log(chalk.yellow('Note: Provider and assertion files will be created when running tests'));
  
  console.log('');
  console.log(chalk.green('Next steps:'));
  console.log('1. Edit tests/cases.yaml to define your test cases');
  console.log('2. Run: claude-code-eval test');
}

module.exports = { initCommand };