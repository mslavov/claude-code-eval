#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs-extra');
const { initCommand } = require('./commands/init');
const { testCommand } = require('./commands/test');

const program = new Command();

program
  .name('claude-code-eval')
  .description('A promptfoo wrapper for evaluating Claude Code custom slash commands and sub-agents')
  .version('1.0.0');

program
  .command('init')
  .description('Initialize evaluation setup in current directory')
  .option('-f, --force', 'overwrite existing files')
  .action(async (options) => {
    try {
      await initCommand(options);
      console.log(chalk.green('✓ Claude Code evaluation setup complete!'));
    } catch (error) {
      console.error(chalk.red('✗ Initialization failed:'), error.message);
      process.exit(1);
    }
  });

program
  .command('test')
  .description('Run tests for Claude Code commands')
  .argument('[commands...]', 'specific commands to test (comma-separated or space-separated)')
  .option('-c, --config <path>', 'path to promptfoo config', 'promptfooconfig.yaml')
  .option('-o, --output <formats...>', 'output formats (html, json, csv)', ['json'])
  .option('-v, --verbose', 'verbose output')
  .action(async (commands, options) => {
    try {
      await testCommand(commands, options);
    } catch (error) {
      console.error(chalk.red('✗ Test execution failed:'), error.message);
      process.exit(1);
    }
  });

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}

program.parse(process.argv);