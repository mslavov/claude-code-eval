# Claude Code Eval

A promptfoo wrapper for evaluating Claude Code custom slash commands and sub-agents.

## Overview

This package provides a simple CLI tool that wraps promptfoo to test Claude Code slash commands and sub-agents. It automatically handles the complexity of running Claude Code in headless mode, managing test isolation with git worktrees, and validating file system changes.

## Features

- **Simple CLI**: Just two commands - `init` and `test`
- **Runtime Discovery**: No need to maintain command registries - discovers commands dynamically
- **Git Worktree Isolation**: Each test runs in a clean git worktree 
- **File Change Validation**: Asserts expected file modifications and content
- **Sub-agent Testing**: Supports testing sub-agent delegation
- **Promptfoo Integration**: Leverages the full promptfoo ecosystem

## Installation

```bash
npm install -g claude-code-eval
```

## Quick Start

1. **Initialize** in your repo:
```bash
claude-code-eval init
```

2. **Edit test cases** in `tests/cases.yaml`:
```yaml
- description: "Test format command"
  vars:
    command: "/format"
    args: ["--style", "prettier"]
    prompt: "Format this TypeScript code"
    files: ["src/example.ts"]
    expectedModified: ["src/example.ts"]
```

3. **Run tests**:
```bash
# Test all commands
claude-code-eval test

# Test specific commands
claude-code-eval test /format /lint
```

## Test Case Format

### Slash Command Testing
```yaml
- description: "Test format command on TypeScript file"
  vars:
    command: "/format"
    args: ["--style", "prettier", "--semicolons"]
    prompt: "Format the TypeScript code using /format command"
    files: ["src/example.ts"]
    repoPath: "."
    gitRef: "main"
    expectedModified: ["src/example.ts"]
    expectedContains:
      src/example.ts: "// Formatted by Claude"
```

### Sub-agent Testing
```yaml
- description: "Test code reviewer sub-agent"
  vars:
    prompt: "Review this function for potential bugs"
    subAgent: "code-reviewer"
    files: ["src/function.js"]
    expectedOutput: "review"
    expectedModified: []
```

## Test Variables

- `command`: Slash command to execute (e.g., "/format", "/lint")
- `args`: Array of command arguments
- `subAgent`: Sub-agent name for delegation testing
- `prompt`: Base prompt for the test
- `files`: Files to include in the test context
- `repoPath`: Repository path (defaults to current directory)
- `gitRef`: Git reference to test against (defaults to HEAD)
- `expectedCreated`: Array of files that should be created
- `expectedModified`: Array of files that should be modified
- `expectedContains`: Object mapping files to expected content strings
- `expectedOutput`: Expected pattern in command output

## Configuration

The tool creates a `promptfooconfig.yaml` with sensible defaults:

```yaml
providers:
  - id: file://providers/claudeCodeProvider.js
    label: "Claude Code (headless)"
    config:
      model: claude-sonnet-4-20250514
      maxTurns: 3
      permissionMode: plan
      allowedTools: ["Read", "Write", "Edit", "Grep", "Glob", "LS"]
```

## How It Works

1. **Test Isolation**: Creates git worktrees for each test to avoid conflicts
2. **Command Discovery**: Automatically finds slash commands and sub-agents at runtime
3. **Headless Execution**: Runs Claude Code with `--output-format json` for structured results
4. **File Validation**: Tracks git changes and validates expected file modifications
5. **Promptfoo Integration**: Uses promptfoo's evaluation engine and reporting

## CLI Commands

### `claude-code-eval init`
Initializes the evaluation setup in the current directory.

Options:
- `-f, --force`: Overwrite existing files

### `claude-code-eval test [commands...]`
Runs tests for specified commands (or all if none specified).

Options:
- `-c, --config <path>`: Promptfoo config path (default: promptfooconfig.yaml)
- `-o, --output <formats...>`: Output formats (default: json)
- `-v, --verbose`: Verbose output

## Examples

```bash
# Initialize project
claude-code-eval init

# Test all discovered commands
claude-code-eval test

# Test specific commands
claude-code-eval test /format
claude-code-eval test /format,/lint,/deploy
claude-code-eval test /format /lint /deploy

# Custom output formats
claude-code-eval test --output html json csv

# Verbose output
claude-code-eval test --verbose
```

## Requirements

- Node.js 18+
- Claude Code CLI installed and configured
- Git repository for test isolation
- promptfoo (installed automatically)

## License

MIT