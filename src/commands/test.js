const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const { spawn } = require('child_process');
const { setupProviderAndAssertions } = require('../utils/setup');
const { discoverCommands } = require('../utils/discovery');

async function testCommand(commands, options) {
  const cwd = process.cwd();
  
  // Check if initialized
  const configPath = path.join(cwd, options.config);
  if (!fs.existsSync(configPath)) {
    throw new Error('Not initialized. Run: claude-code-eval init');
  }
  
  console.log(chalk.blue('Setting up Claude Code evaluation...'));
  
  // Ensure provider and assertions exist
  await setupProviderAndAssertions(cwd);
  
  // Parse command list
  let commandsToTest = [];
  if (commands && commands.length > 0) {
    // Handle both comma-separated and space-separated
    commandsToTest = commands.flatMap(cmd => cmd.split(',').map(c => c.trim()));
    console.log(chalk.gray(`Testing specific commands: ${commandsToTest.join(', ')}`));
  } else {
    console.log(chalk.gray('Testing all discovered commands'));
  }
  
  // Build promptfoo command
  const promptfooArgs = [
    'eval',
    '-c', options.config
  ];
  
  // Add output formats
  for (const format of options.output) {
    promptfooArgs.push('-o', `results.${format}`);
  }
  
  // Add verbose flag
  if (options.verbose) {
    promptfooArgs.push('--verbose');
  }
  
  // Set environment variables for command filtering
  const env = { ...process.env };
  if (commandsToTest.length > 0) {
    env.CLAUDE_CODE_EVAL_FILTER_COMMANDS = commandsToTest.join(',');
  }
  
  console.log(chalk.blue('Running promptfoo evaluation...'));
  console.log(chalk.gray(`Command: npx promptfoo ${promptfooArgs.join(' ')}`));
  
  // Run promptfoo
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['promptfoo', ...promptfooArgs], {
      cwd,
      env,
      stdio: 'inherit'
    });
    
    child.on('close', (code) => {
      if (code === 0) {
        console.log(chalk.green('✓ Evaluation completed successfully!'));
        
        // Show results info
        const resultFiles = options.output.map(format => `results.${format}`);
        console.log(chalk.gray(`Results saved to: ${resultFiles.join(', ')}`));
        
        resolve();
      } else {
        reject(new Error(`promptfoo exited with code ${code}`));
      }
    });
    
    child.on('error', (error) => {
      reject(new Error(`Failed to start promptfoo: ${error.message}`));
    });
  });
}

module.exports = { testCommand };